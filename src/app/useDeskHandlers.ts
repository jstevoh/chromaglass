import { useCallback, useEffect, useMemo, useRef, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from 'react';
import { PALETTE, DROPPER_COLORS } from '../constants';
import { applyStageModeAttr, buildStageStatus, countMissingCues, isStageMode } from '../components/desk/stageMode';
import { BUBBLE_DIAL_DEFAULTS } from '../lib/bubbleDials';
import { getFlashGuardRule } from '../lib/flashGuard';
import { useHelperLost } from '../components/plateMac';
import { formatTimecode, type TimecodePosition } from '../lib/timecode';
import { clockText } from '../lib/performanceTake';
import { songLabel, type SongRef } from '../lib/songRef';
import { closePanel, isSectionPanel, openPanel, openPanels, type DeskLayout } from '../lib/deskLayout';
import { PHONE_OFF_KEY } from '../lib/phone';
import type { ArmedLook, AudioSource } from './shared';
import type { Cue, SetAction, SetItemAction } from '../components/desk/deskProps';
import type { PhoneLook, PhoneTabs, PhoneTool } from '../components/phone/PhoneStage';
import type { ExistingLook } from '../components/phone/PhoneSaveForm';
import type { VideoShelfProps } from '../components/VideoShelf';
import type { MixTakes } from '../lib/mixFade';
import type { EngineStatus } from '../lib/platform';
import type { Preset } from '../presets';
import type { UserPreset } from '../lib/userPresets';
import type { SetItem, SetList } from '../lib/setList';
import type { Track } from '../lib/musicLibrary';
import type { GoOn, LiquidType, VisualizerSettings } from '../types';
import type { TabEdit } from '../hooks/useDeskLayout';
import type { EarView } from '../hooks/useEarView';
import type { MidiPanelProps } from '../components/MidiPanel';
import { toolMidiOf } from '../components/ToolAmount';
import { driveOnListen } from '../lib/musicCords';
import type { TempoLabel } from '../lib/tempo';
import type { OscOutLabel } from '../lib/oscOut';
import type { HandTool } from './useHand';
import { publishReadyFeed } from './readyNow';
import type { ClearFilmDials } from '../components/phone/PhoneClearFilm';

/**
 * Stable handlers and memoised prop slices for the desk and the phone (PLAN 46h).
 *
 * A MIDI fader flushes to React ten times a second (`RIDE_VIEW_MS`) and a Go fade
 * steps `settings` thirty times a second. Before this module, `App()` built roughly
 * a hundred inline arrow functions, array `.map`/`.filter` copies and status objects
 * on every render, so nothing under `<Desk>`, `<PhonePlay>` or `<PhoneStage>` could
 * bail out: on the owner's Mac `scripts/renders.mjs` counted ~7,757 components/s on
 * a fader (~776 per render) and ~24,624 components/s on a Go fade on the laptop, and
 * ~679 components/s on the phone.
 *
 * As `useEarView` isolated the ear's leaves in 46f, this module holds all live
 * closures and state from `App()` in one ref updated each render and hands down a
 * single frozen callback table whose function identities never change, alongside
 * memoised slices keyed only on the inputs each surface reads. Paired with
 * `React.memo` on the desk's panels, controls and phone views (`deskEqual.ts`), a
 * setting that moves re-renders only the control that shows it.
 */

export const DESK_SWATCHES: { hex: string; name: string }[] = PALETTE.map(c => ({ hex: c.hex, name: c.name }));
export const PHONE_PLAY_DYES: readonly string[] = DROPPER_COLORS.slice(0, 8);

export interface DeskHandlersDeps {
  // Desk & tabs
  deskTabs: { tabs: { id: string; name: string }[]; edit: (e: TabEdit) => void; reset: (id: string) => void };
  deskTab: string;
  setDeskTab: (id: string) => void;
  deskLayout: DeskLayout;
  onDeskLayout: (change: (l: DeskLayout) => DeskLayout) => void;
  songsScreen: (embed: boolean) => ReactNode;
  sequencesScreen: (embed: boolean) => ReactNode;
  sectionPanel: (id: string) => ReactNode;

  // Sheets & overlays
  setShowSongs: Dispatch<SetStateAction<boolean>>;
  setShowSequencer: Dispatch<SetStateAction<boolean>>;
  setShowTrackPanel: Dispatch<SetStateAction<boolean>>;
  setShowStage: Dispatch<SetStateAction<boolean>>;
  setShowSettings: Dispatch<SetStateAction<boolean>>;
  setShowHelp: Dispatch<SetStateAction<boolean>>;
  setHelpFocus: Dispatch<SetStateAction<string | null>>;
  setShowPalette: Dispatch<SetStateAction<boolean>>;
  setShowShortcuts: Dispatch<SetStateAction<boolean>>;
  setShowRecordPanel: Dispatch<SetStateAction<boolean>>;
  setAddingToSet: Dispatch<SetStateAction<boolean>>;
  setSettingsSection: Dispatch<SetStateAction<string | null>>;
  setBench: Dispatch<SetStateAction<{ running: boolean; done: number; total: number; label: string; text: string | null }>>;
  openSettingsAt: (section: string) => void;
  openAllSettings: () => void;
  openAccount?: () => void;

  // Document & presets
  sendToWallRef: RefObject<() => void>;
  saveLook: () => void;
  replaceLook: () => void;
  replacePresetById: (id: string) => void;
  saveCurrentPreset: (name: string, desc: string, forSong: boolean) => void;
  newPlate: () => void;
  userPresets: { presets: UserPreset[]; exportPreset: (p: UserPreset) => void };
  applyUserPreset: (p: UserPreset) => void;
  deleteSavedLook: (id: string) => void;
  swatchOf: (id?: string) => string;
  docId: string | null;
  docName: string;
  pinnedLookName: string | null;
  activePresetId: string | null;
  /** The look on the plate, which stays that look when a dial is turned (`activePresetId` does not); Build a look's "its own". */
  pinnedPresetId: string | null;
  allPresets: Preset[];

  // Recording & layers
  toggleRecording: () => void;
  recordingAny: boolean;
  recordSeconds: number;
  recorderLastTake: { blob: Blob; filename: string; url: string } | null;
  perfLive: boolean;
  perfClock: string | null;
  perfTitle?: string;
  setActiveLayer: Dispatch<SetStateAction<number>>;
  activeLayer: number;
  addLayer: () => void;
  removeLayer?: () => void;

  // Set list & look fades
  cues: Cue[];
  setName?: string;
  liveId?: string | null;
  nextId?: string | null;
  canBack?: boolean;
  lookValueOf?: (key: keyof VisualizerSettings) => number | undefined;
  savedSets: SetList[];
  addToSet: (kind: 'look' | 'saved' | 'sequence', id: string) => void;
  onSetAction: (a: SetAction, name?: string) => void;
  onItemAction: (id: string, a: SetItemAction) => void;
  currentSong: SongRef | null;
  setActive: boolean;
  setListRef: RefObject<SetList>;
  lookOfItem: (item: SetItem) => ArmedLook | null;
  sendLook: (look: ArmedLook, seconds: number) => void;
  fadeSeconds: number;
  setFadeSeconds: Dispatch<SetStateAction<number>>;
  cued: ArmedLook | null;
  setCued: Dispatch<SetStateAction<ArmedLook | null>>;
  cueAny: (id: string) => void;
  cueLook: (id: string) => void;
  goLookNow: (id: string, seconds?: number) => void;
  goLook: (seconds?: number, on?: GoOn) => void;
  revertLook: () => void;
  goBackPlate: () => void;
  backLookNow: (id: string) => void;
  backFollowsFront: () => void;
  backLookName: string | null;

  // Settings, controls & materials
  settings: VisualizerSettings;
  updateSettings: (patch: Partial<VisualizerSettings>) => void;
  isActive: boolean;
  setIsActive: Dispatch<SetStateAction<boolean>>;
  isAutomated: boolean;
  setIsAutomated: Dispatch<SetStateAction<boolean>>;
  ccFor: (key: keyof VisualizerSettings) => number | null;
  rideKeys: (keyof VisualizerSettings)[];
  setRideKeys: (keys: (keyof VisualizerSettings)[]) => void;
  recipeKeys: (keyof VisualizerSettings)[];
  setRecipeKeys: (keys: (keyof VisualizerSettings)[]) => void;
  drainPlate: () => void;
  clearPlate: () => void;
  luckyPlate: (kind?: unknown) => void;
  showPanelClosedUndo: (panelTitle: string, restore: () => void) => void;
  liquidTypes: LiquidType[];
  selectedLiquidId: string;
  setSelectedLiquidId: (id: string) => void;
  updateLiquidColor: (id: string, hex: string) => void;
  selectPalette: (i: number | null) => void;
  paletteFromFile: (file: File) => Promise<string | null>;
  fileInputRef: RefObject<HTMLInputElement | null>;
  videoInputRef: RefObject<HTMLInputElement | null>;
  musicInputRef: RefObject<HTMLInputElement | null>;
  activeTool: HandTool;
  setActiveTool: Dispatch<SetStateAction<HandTool>>;
  toolAmounts: Record<string, number>;
  setToolAmount: (tool: string, v: number) => void;
  flickPlate: (layer: number) => void;

  // Status, audio & phone
  deskAudio: ReactNode;
  engineStatus: EngineStatus | null;
  sequencerStatus: { running: boolean; sequenceId: string | null; name: string | null; stageName: string | null };
  sequencerPlay: (id?: string) => void;
  sequencerStop: () => void;
  livePhoneCount: number;
  audioSource: AudioSource;
  handleSourceChange: (src: AudioSource) => Promise<void>;
  songFollowLine: string | null;
  musicTrackTitle?: string | null;
  musicFile: { name: string; track?: Track | null } | null;
  musicPlaying: boolean;
  earDeaf: boolean;
  tempoLabel: TempoLabel;
  heardBpm: number;
  tilt: { supported: boolean; on: boolean; refused: boolean; silent: boolean };
  toggleTilt: () => Promise<void>;
  choosePhoneScreen: (screen: 'play' | 'stage') => void;
  setPhone: Dispatch<SetStateAction<boolean>>;
  ambientMode: boolean;
  showActivity: boolean;
  setShowActivity: Dispatch<SetStateAction<boolean>>;
  midi: MidiPanelProps['midi'];
  dawStatus?: MidiPanelProps['dawStatus'];

  // Embedded section & screen non-settings dependencies
  mixTakes: MixTakes;
  musicEnabled: boolean;
  earView: EarView;
  audioInputs: readonly unknown[];
  audioInputId: string;
  blackout: boolean;
  projectorMode: string;
  projectorLabel: string | null;
  output: unknown;
  wakeLock: unknown;
  wallTest: unknown;
  oscOut: OscOutLabel | null;
  timecode: TimecodePosition | null;
  sceneOn: boolean;
  sceneState: unknown;
  cameras: readonly unknown[];
  sceneDeviceId: string;
  filmSource: string;
  filmName: string | null;
  video: VideoShelfProps;
  filmCameraId: string;
  filmCamera: unknown;
  filmCameraLost: boolean;
  markLoaded: boolean;
  musicTime: { t: number; d: number };
  musicLoop: boolean;
  droneParams: unknown;
  droneRunning: boolean;
  songShows: unknown;
  actionSets: unknown;
  lookChoices: unknown;
  followSongs: boolean;
  listen: unknown;
  songRuntimeStatus: unknown;
  /** Bumped on `cg-license-changed`, so sections that gate on the tier redraw. */
  licenseTick: number;
  sequencerSequences: unknown;
  sequencerSelectedId: string | null;
  musicSection: unknown;
}

export function useDeskHandlers(d: DeskHandlersDeps) {
  const latest = useRef(d);
  latest.current = d;

  const stageModeOn = isStageMode(d.settings);
  useEffect(() => {
    applyStageModeAttr(stageModeOn);
  }, [stageModeOn]);

  // The Ready list (PLAN 54r-6) is drawn with no props, on the desk and on the phone, and these three
  // readings are only App()'s. They are handed to its holder here because this hook is already given them
  // and is called on every layout; App() itself may not grow. `wakeLock` is typed unknown in these deps
  // (the stage status only passes it on), so its two fields are read by name.
  const wake = d.wakeLock as { supported?: boolean; held?: boolean } | null | undefined;
  const wakeSupported = wake ? !!wake.supported : null;
  const wakeHeld = !!wake?.held;
  useEffect(() => {
    publishReadyFeed({ engine: d.engineStatus, deaf: d.earDeaf, wake: wakeSupported === null ? null : { supported: wakeSupported, held: wakeHeld } });
  }, [d.engineStatus, d.earDeaf, wakeSupported, wakeHeld]);

  const handlers = useRef({
    onResetDeskGuard: () => { const c = latest.current; c.deskTabs.reset(c.deskTab); },
    onTab: (id: string) => { const c = latest.current; c.setShowSongs(false); c.setShowSequencer(false); c.setDeskTab(id); },
    onStage: () => { const c = latest.current; c.setShowStage(true); c.setShowSettings(false); c.setShowHelp(false); },
    onSearch: () => latest.current.setShowPalette(true),
    onOpenSettings: () => latest.current.openAllSettings(),
    onOpenShortcuts: () => latest.current.setShowShortcuts(true),
    onOpenAccount: () => latest.current.openAccount?.(),
    onSendToWall: () => latest.current.sendToWallRef.current(),
    onSave: () => latest.current.saveLook(),
    onSaveOver: () => latest.current.replaceLook(),
    onReplace: () => latest.current.replaceLook(),
    onReplaceExisting: (id: string) => latest.current.replacePresetById(id),
    onNew: () => latest.current.newPlate(),
    onOpenSaved: (id: string) => {
      const c = latest.current;
      const u = c.userPresets.presets.find(q => q.id === id);
      if (u) c.applyUserPreset(u);
    },
    onDeleteSaved: (id: string) => latest.current.deleteSavedLook(id),
    onExportLook: (id: string) => {
      const c = latest.current;
      const p = c.userPresets.presets.find(u => u.id === id);
      if (p) c.userPresets.exportPreset(p);
    },
    onToggleRecord: () => latest.current.toggleRecording(),
    onRecordOptions: () => latest.current.setShowRecordPanel(true),
    onLayer: (n: number) => latest.current.setActiveLayer(n),
    onAddLayer: () => latest.current.addLayer(),
    onRemoveLayer: () => latest.current.removeLayer?.(),
    onAddToSet: () => latest.current.setAddingToSet(true),
    onSetAction: (a: SetAction, name?: string) => latest.current.onSetAction(a, name),
    onItemAction: (id: string, a: SetItemAction) => latest.current.onItemAction(id, a),
    onCue: (id: string) => latest.current.cueAny(id),
    onCueNow: (id: string) => {
      const c = latest.current;
      if (!c.setActive) { c.goLookNow(id); return; }
      const item = c.setListRef.current.items.find(i => i.id === id);
      const look = item ? c.lookOfItem(item) : null;
      if (look) c.sendLook(look, look.fade ?? c.fadeSeconds);
    },
    onGo: () => latest.current.goLook(),
    onGoBar: () => latest.current.goLook(undefined, 'bar'),
    onGoOn: (m: GoOn) => latest.current.updateSettings({ goOn: m }),
    onBack: () => latest.current.revertLook(),
    onRevert: () => latest.current.revertLook(),
    onCancelCue: () => latest.current.setCued(null),
    onGoBackPlate: () => latest.current.goBackPlate(),
    onBackFollowsFront: () => latest.current.backFollowsFront(),
    onBackLook: (id: string) => latest.current.backLookNow(id),
    onFade: (s: number) => latest.current.setFadeSeconds(s),
    onCueSaved: (id: string) => latest.current.cueLook(id),
    onSendSaved: (id: string) => latest.current.goLookNow(id),
    onAddSavedToSet: (id: string) => latest.current.addToSet('saved', id),
    onDrain: () => latest.current.drainPlate(),
    onClear: () => latest.current.clearPlate(),
    onSetting: (patch: Partial<VisualizerSettings>) => latest.current.updateSettings(patch),
    onAutomate: (on: boolean) => latest.current.setIsAutomated(on),
    onRideKeys: (keys: (keyof VisualizerSettings)[]) => latest.current.setRideKeys(keys),
    onRecipeKeys: (keys: (keyof VisualizerSettings)[]) => latest.current.setRecipeKeys(keys),
    // Randomise, or with a word one of its part rolls: a mash-up or the colours alone (usePlateUndo's luckyPlate).
    onRandomise: (kind?: unknown) => latest.current.luckyPlate(kind),
    onPanelClosed: (title: string, restore: () => void) => latest.current.showPanelClosedUndo(title, restore),
    onBottle: (id: string) => latest.current.setSelectedLiquidId(id),
    onDye: (hex: string) => { const c = latest.current; c.updateLiquidColor(c.selectedLiquidId, hex); },
    onPalette: (i: number | null) => latest.current.selectPalette(i),
    onPicturePalette: (file: File) => latest.current.paletteFromFile(file),
    onImageDye: () => latest.current.fileInputRef.current?.click(),
    onVideoDye: () => latest.current.videoInputRef.current?.click(),
    onMusicFile: () => latest.current.musicInputRef.current?.click(),
    onTool: (t: string) => latest.current.setActiveTool(t as HandTool),
    onPhoneTool: (t: PhoneTool) => latest.current.setActiveTool(t),
    onToolAmount: (v: number) => { const c = latest.current; c.setToolAmount(c.activeTool, v); },
    onAmountFor: (tool: string, v: number) => latest.current.setToolAmount(tool, v),
    onMagnetSize: (v: number) => latest.current.updateSettings({ magnetSize: v }),
    onOpenSection: (id: string) => latest.current.openSettingsAt(id),

    // Phone-specific actions
    onPhoneLook: (id: string) => latest.current.goLookNow(id),
    onPhoneSaveLook: (name: string, desc?: string, forSong?: boolean) =>
      latest.current.saveCurrentPreset(name, desc ?? '', forSong ?? false),
    onPhoneListen: (on: boolean) => {
      const c = latest.current;
      const drive = on ? driveOnListen(c.settings) : undefined;
      if (drive !== undefined) c.updateSettings({ audioImpact: drive });
      void c.handleSourceChange(on ? 'microphone' : 'none');
    },
    onAllControls: () => latest.current.choosePhoneScreen('stage'),
    onPlayScreen: () => latest.current.choosePhoneScreen('play'),
    onFullLayout: () => {
      try { sessionStorage.setItem(PHONE_OFF_KEY, '1'); } catch { /* private: this render only */ }
      latest.current.setPhone(false);
    },
    onPlayToggle: () => latest.current.setIsActive(v => !v),
    onEvolveSpeed: (v: number) => latest.current.updateSettings({ automateRate: v }),
    onSpin: () => { const c = latest.current; c.flickPlate(c.activeLayer); },
    onCamera: (cam: 'hold' | 'follow' | 'auto') => latest.current.updateSettings({ macroCamera: cam }),
    onToggleTilt: () => { void latest.current.toggleTilt(); },
    onAudioSource: (src: AudioSource) => { void latest.current.handleSourceChange(src); },
    onSoundDrive: (v: number) => latest.current.updateSettings({ audioImpact: v }),
    onToggleShow: () => {
      const c = latest.current;
      if (c.sequencerStatus.running) c.sequencerStop();
      else if (c.sequencerStatus.sequenceId) c.sequencerPlay();
      else c.sequencerPlay('light-show-night');
    },
    onSongFollow: (v: number) => latest.current.updateSettings({ songFollow: v }),
    onBeatAccent: (v: number) => latest.current.updateSettings({ beatAccent: v }),
    onFingering: (v: number) => latest.current.updateSettings({ fingering: v }),
    onThinGap: (v: number) => latest.current.updateSettings({ thinGap: v }),
    onPressLift: (v: number) => latest.current.updateSettings({ plateSpring: v }),
    onBenDay: (v: number) => latest.current.updateSettings({ benDay: v }),
    onLampGround: (v: number) => latest.current.updateSettings({ lampGround: v }),
    onTwoProjectors: (v: number) => latest.current.updateSettings({ twoProjectors: v }),
    onProjectorFocus: (v: number) => latest.current.updateSettings({ projectorFocus: v }),
    onBubbleGlow: (v: number) => latest.current.updateSettings({ bubbleGlow: v }),
    onBubbleTint: (v: number) => latest.current.updateSettings({ bubbleTint: v }),
    onSlosh: (v: number) => latest.current.updateSettings({ slosh: v }),
    onPhoneSettings: () => { const c = latest.current; c.setSettingsSection(null); c.setShowSettings(true); c.setShowHelp(false); },
    onPhoneSongs: () => { const c = latest.current; c.setShowSongs(true); c.setShowTrackPanel(false); },
    onPhoneGuide: () => { const c = latest.current; c.setShowHelp(true); c.setShowSettings(false); },
    onMidiSetup: () => latest.current.openSettingsAt('midi'),
    onPhoneTabAdd: (id: string) => latest.current.onDeskLayout(l => openPanel(l, id, 'deck')),
    onPhoneTabRemove: (id: string) => latest.current.onDeskLayout(l => closePanel(l, id)),
    onPhoneTabRender: (id: string) => {
      const c = latest.current;
      if (id === 'songs') return c.songsScreen(true);
      if (id === 'sequences') return c.sequencesScreen(true);
      return isSectionPanel(id) && id !== 'mixer' ? c.sectionPanel(id) : null;
    },

    // Overlay close callbacks
    onCloseBench: () => latest.current.setBench(b => ({ ...b, text: null })),
    onClosePalette: () => latest.current.setShowPalette(false),
    onCloseShortcuts: () => latest.current.setShowShortcuts(false),
    onCloseHelp: () => { const c = latest.current; c.setShowHelp(false); c.setHelpFocus(null); },
  }).current;

  // Functions called synchronously during render (their identity changes only when their map changes).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ccFor = useCallback((key: keyof VisualizerSettings) => latest.current.ccFor(key), [d.midi.map.bindings]);
  const amountOf = useCallback((t: string) => latest.current.toolAmounts[t] ?? 1, [d.toolAmounts]);

  const midiSlice = useMemo(() => d.midi,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      d.midi.supported, d.midi.enabled, d.midi.open, d.midi.error,
      d.midi.inputs, d.midi.outputs, d.midi.ports, d.midi.activeInputName,
      d.midi.map, d.midi.learning, d.midi.softTakeover, d.midi.clocked,
      d.midi.bank, d.midi.padLayout, d.midi.watched,
    ]);

  // Embedded screens: rebuilt only when Songs or Sequencer state changes, never on `settings`.
  // Each depends on its whole status object, not on the fields that name the show: the
  // panels draw the running clock (`status.t`, `status.last`) and the stage and its
  // progress bar (`status.stageIndex`, `status.progress`), and the first version of this
  // listed only the names, so a running show's clock and bar stood still on the desk
  // (CHANGES review of 46h). Both are `useState` objects (`useSongShows`,
  // `useShowSequencer`) that change identity exactly when something in them changes,
  // and the song clock is already rounded to whole seconds where it is set.
  const songsEmbed = useMemo(() => d.songsScreen(true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d.songShows, d.actionSets, d.lookChoices, d.currentSong, d.followSongs, d.listen, d.songRuntimeStatus, d.userPresets.presets]);
  const sequencesEmbed = useMemo(() => d.sequencesScreen(true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d.sequencerSequences, d.sequencerSelectedId, d.sequencerStatus, d.musicSection, d.allPresets, d.currentSong]);
  const screens = useMemo(() => ({ songs: songsEmbed, sequences: sequencesEmbed }), [songsEmbed, sequencesEmbed]);

  // Token of non-`settings` inputs read by embedded SettingsPanel sections, so `SectionBody`
  // bails out on settings rides/fades that do not touch its section while still updating on
  // any room, film, audio, MIDI, output or pin change (`renderSection` changes identity then).
  const timecodeStr = d.timecode ? formatTimecode(d.timecode) : null;
  const spinBpm = d.tempoLabel.source ? d.tempoLabel.bpm : d.heardBpm;
  const shownFilmName = d.filmSource === 'file' ? d.filmName : null;
  const shownFilmCamera = d.filmSource === 'camera' ? d.filmCamera : null;
  const shownSceneState = d.sceneOn ? d.sceneState : null;
  const embedDeps = useMemo(() => ({}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      d.mixTakes, d.backLookName, d.activePresetId, d.musicEnabled, d.earView, d.engineStatus,
      d.audioSource, d.audioInputs, d.audioInputId, d.blackout, d.projectorMode, d.projectorLabel,
      d.output, d.wakeLock, d.wallTest, d.tempoLabel, d.oscOut, spinBpm, d.midi.clocked, timecodeStr,
      d.liquidTypes, d.rideKeys, d.recipeKeys, midiSlice, d.sceneOn, shownSceneState, d.cameras, d.sceneDeviceId,
      d.filmSource, shownFilmName, d.video, d.filmCameraId, shownFilmCamera, d.filmCameraLost, d.markLoaded,
      d.musicPlaying, d.musicTime.t, d.musicTime.d, d.musicLoop, d.musicFile?.name, d.musicFile?.track,
      d.droneParams, d.droneRunning, d.ambientMode, d.earDeaf,
      // Simulation's 1024² lock reads the licence at render; a Pro unlock or a sign-in bumps this.
      d.licenseTick,
    ]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const renderSection = useCallback((id: string) => latest.current.sectionPanel(id), [embedDeps]);

  // Desk status & collections
  const sequenceLine = d.sequencerStatus.running
    ? `${d.sequencerStatus.name ?? 'sequence'}${d.sequencerStatus.stageName ? ` · ${d.sequencerStatus.stageName}` : ''}`
    : null;
  const recClock = d.recordingAny ? clockText(d.recordSeconds) : null;
  const liveLookTitle = useMemo(
    () => d.allPresets.find(p => p.id === d.activePresetId)?.name ?? d.pinnedLookName ?? (d.docName || null),
    [d.allPresets, d.activePresetId, d.pinnedLookName, d.docName],
  );
  const cuedLookId = d.cued && !d.cued.item ? d.cued.id : null;
  const cuedLookName = d.cued && !d.cued.item ? d.cued.name : null;
  const cuedLook = useMemo(
    () => (cuedLookId !== null && cuedLookName !== null ? { id: cuedLookId, name: cuedLookName } : null),
    [cuedLookId, cuedLookName],
  );
  const armedTitle = d.cued?.name ?? cuedLookName ?? null;
  const missingCues = useMemo(() => countMissingCues(d.cues), [d.cues]);
  const flashRule = getFlashGuardRule();
  /*
    The Mac app's lost Metal helper, the page's own word (13-native-6b-14j).
    Read here, where the one stage status the desk's strip and the phone's
    both show is built, so the two say it together. The app leaves its own
    note off the picture because this says it (6b-14n), and this stays for
    the rest of the launch, as the plate stays on the page's engine for the
    rest of it.
  */
  const helperLost = useHelperLost()?.item ?? null;
  const stageStatus = useMemo(() => buildStageStatus({
    liveName: liveLookTitle,
    blackout: d.blackout,
    armedName: armedTitle,
    audioSource: d.audioSource,
    earDeaf: d.earDeaf,
    musicTrackTitle: d.musicTrackTitle ?? d.musicFile?.name ?? null,
    musicPlaying: d.musicPlaying,
    bpm: spinBpm,
    projectorMode: d.projectorMode,
    projectorLabel: d.projectorLabel,
    wallPreviewHeld: d.projectorMode !== 'off' && !!d.docId && d.docName !== liveLookTitle,
    filmCameraLost: d.filmCameraLost,
    missingCues,
    engineStatus: d.engineStatus,
    flashRule,
    helperLost,
  }), [
    liveLookTitle, d.blackout, armedTitle, d.audioSource, d.earDeaf,
    d.musicTrackTitle, d.musicFile?.name, d.musicPlaying, spinBpm,
    d.projectorMode, d.projectorLabel, d.docId, d.docName,
    d.filmCameraLost, missingCues, d.engineStatus, flashRule, helperLost,
  ]);
  const status = useMemo(() => ({
    audio: d.deskAudio,
    engine: d.engineStatus,
    sequence: sequenceLine,
    phone: d.livePhoneCount,
    rec: recClock,
    song: d.songFollowLine,
    midiActivity: d.showActivity,
    stage: stageStatus,
  }), [d.deskAudio, d.engineStatus, sequenceLine, d.livePhoneCount, recClock, d.songFollowLine, d.showActivity, stageStatus]);

  const savedLooks = useMemo(
    () => d.userPresets.presets.map(u => ({ id: u.id, name: u.name, swatch: d.swatchOf(u.id), description: u.description, ...(u.made ? { made: u.made } : {}) })),
    [d.userPresets.presets, d.swatchOf],
  );
  const savedSetsNames = useMemo(() => d.savedSets.map(x => x.name), [d.savedSets]);
  const perfClockStr = d.perfLive ? (d.perfClock ?? '0:00') : null;
  const performance = useMemo(
    () => (perfClockStr !== null ? { clock: perfClockStr, title: d.perfTitle } : null),
    [perfClockStr, d.perfTitle],
  );
  const dyeBottles = useMemo(() => d.liquidTypes.filter(l => !l.behaviour), [d.liquidTypes]);
  const behaviourBottles = useMemo(() => d.liquidTypes.filter(l => !!l.behaviour), [d.liquidTypes]);
  const songNow = useMemo(() => (d.currentSong ? songLabel(d.currentSong) : null), [d.currentSong]);

  // Phone slices
  const saveSuggestion = d.docId ? `${d.docName} 2` : d.pinnedLookName ? `${d.pinnedLookName} (mine)` : 'My look';
  const replaceName = d.docId ? d.docName : null;
  const trackTitle = d.musicTrackTitle ?? null;
  const phoneSave = useMemo(() => ({
    saveSuggestion,
    replaceName,
    onReplace: handlers.onReplace,
    songName: trackTitle,
    existingLooks: d.userPresets.presets as ExistingLook[],
    onReplaceExisting: handlers.onReplaceExisting,
    stageStatus,
  }), [saveSuggestion, replaceName, handlers.onReplace, trackTitle, d.userPresets.presets, handlers.onReplaceExisting, stageStatus]);

  const phonePlayRecording = useMemo(() => ({
    supported: true,
    on: d.recordingAny,
    seconds: d.recordSeconds,
    onToggle: handlers.onToggleRecord,
    take: d.recorderLastTake,
  }), [d.recordingAny, d.recordSeconds, handlers.onToggleRecord, d.recorderLastTake]);

  const userLookIds = useMemo(() => new Set(d.userPresets.presets.map(p => p.id)), [d.userPresets.presets]);

  const openPanelIds = useMemo(() => openPanels(d.deskLayout), [d.deskLayout]);
  const phoneOwnData = useMemo(() => ({
    cues: d.cues,
    setName: d.setName ?? d.setListRef.current?.name ?? 'Set list',
    savedSets: savedSetsNames,
    onAddToSet: handlers.onAddToSet,
    onSetAction: handlers.onSetAction,
    onItemAction: handlers.onItemAction,
    songNow,
    liveId: d.liveId ?? (d.setActive ? null : d.activePresetId),
    nextId: d.nextId ?? (d.setActive ? (d.cued?.item ?? null) : (d.cued?.id ?? null)),
    onCue: handlers.onCue,
    onCueNow: handlers.onCueNow,
    onGo: handlers.onGo,
    goOn: d.settings.goOn ?? 'now',
    onGoOn: handlers.onGoOn,
    onGoBar: handlers.onGoBar,
    onBack: handlers.onBack,
    canBack: d.canBack,
    fade: d.fadeSeconds,
    onFade: handlers.onFade,
    cuedLook,
    liveLookId: d.activePresetId,
    savedLooks,
    onCueSaved: handlers.onCueSaved,
    onSendSaved: handlers.onSendSaved,
    onAddSavedToSet: handlers.onAddSavedToSet,
    rideKeys: d.rideKeys,
    onRideKeys: handlers.onRideKeys,
    recipeKeys: d.recipeKeys,
    onRecipeKeys: handlers.onRecipeKeys,
    ccFor,
    lookValueOf: d.lookValueOf,
    blackout: d.blackout,
    midiName: midiSlice.activeInputName ?? null,
  }), [
    d.cues, d.setName, d.setListRef, savedSetsNames, handlers, songNow, d.liveId, d.nextId,
    d.setActive, d.activePresetId, d.cued, d.canBack, d.fadeSeconds, cuedLook, savedLooks,
    d.rideKeys, d.recipeKeys, ccFor, d.lookValueOf, d.blackout, midiSlice.activeInputName, d.settings.goOn,
  ]);
  const phoneDeskTabs = useMemo<PhoneTabs>(() => ({
    tabs: d.deskTabs.tabs,
    tab: d.deskTab,
    onTab: d.setDeskTab,
    onEdit: d.deskTabs.edit,
    panels: openPanelIds,
    onAdd: handlers.onPhoneTabAdd,
    onRemove: handlers.onPhoneTabRemove,
    render: handlers.onPhoneTabRender,
    own: phoneOwnData,
    // `screens` and `embedDeps` ensure `More -> Tabs` re-renders if an embedded panel's non-settings inputs change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [d.deskTabs.tabs, d.deskTab, d.setDeskTab, d.deskTabs.edit, openPanelIds, handlers, phoneOwnData, screens, embedDeps]);

  const spinAuto = d.settings.spinAuto ?? 0;
  const spinRpm = d.settings.spinRpm ?? 6;
  const spinBeats = d.settings.spinBeats ?? 16;
  const { tempoLabel, heardBpm, mixTakes, backLookName } = d;
  const phoneSpin = useMemo(
    () => ({ auto: spinAuto, rpm: spinRpm, beats: spinBeats, bpm: tempoLabel.source ? tempoLabel.bpm : heardBpm, onChange: handlers.onSetting }),
    [spinAuto, spinRpm, spinBeats, tempoLabel.source, tempoLabel.bpm, heardBpm, handlers.onSetting],
  );

  const phoneTilt = useMemo(
    () => ({ supported: d.tilt.supported, on: d.tilt.on, refused: d.tilt.refused, silent: d.tilt.silent, onToggle: handlers.onToggleTilt }),
    [d.tilt.supported, d.tilt.on, d.tilt.refused, d.tilt.silent, handlers.onToggleTilt],
  );

  const nowName = d.musicFile?.name ?? null;
  const nowSrc = d.musicFile?.track?.src ?? null;
  const phoneNowPlaying = useMemo(
    () => (nowName !== null ? { name: nowName, src: nowSrc } : null),
    [nowName, nowSrc],
  );

  const showPaused = !!d.sequencerStatus.sequenceId && !d.sequencerStatus.running;
  const showScenes = (d.settings.pacing ?? 0) > 0;
  const phoneShow = useMemo(() => ({
    running: d.sequencerStatus.running,
    paused: showPaused,
    name: d.sequencerStatus.name,
    scenes: showScenes,
    onToggle: handlers.onToggleShow,
  }), [d.sequencerStatus.running, showPaused, d.sequencerStatus.name, showScenes, handlers.onToggleShow]);

  const reactionOn = (d.settings.chemistry ?? 0) > 0.001 || (d.settings.turingPrint ?? 0) > 0.001;
  const reactionPattern = d.settings.chemistryPattern ?? 0;
  const reactionWidth = d.settings.chemistryWidth ?? 0.5;
  const reactionPrint = d.settings.turingPrint ?? 0;
  const reactionInk = d.settings.turingInk ?? 0;
  const reactionDrift = d.settings.turingDrift ?? 0;
  const phoneReaction = useMemo(() => ({
    on: reactionOn,
    pattern: reactionPattern,
    width: reactionWidth,
    print: reactionPrint,
    ink: reactionInk,
    drift: reactionDrift,
  }), [reactionOn, reactionPattern, reactionWidth, reactionPrint, reactionInk, reactionDrift]);

  const phoneFilm = useMemo<ClearFilmDials>(
    () => ({
      clearFilm: d.settings.clearFilm, clearFilmDye: d.settings.clearFilmDye, clearFilmDyeColor: d.settings.clearFilmDyeColor,
      clearFilmArms: d.settings.clearFilmArms, clearFilmPulse: d.settings.clearFilmPulse, clearFilmStars: d.settings.clearFilmStars,
    }),
    [d.settings.clearFilm, d.settings.clearFilmDye, d.settings.clearFilmDyeColor, d.settings.clearFilmArms, d.settings.clearFilmPulse, d.settings.clearFilmStars],
  );

  // Where the projector is focused, for the liquid and for the bubbles: one
  // bundle, so the phone's stage takes a new one without another pair of lines in App.
  const phoneFocus = useMemo(() => ({
    projectorFocus: d.settings.projectorFocus ?? 0.5,
    onProjectorFocus: handlers.onProjectorFocus,
    bubbleGlow: d.settings.bubbleGlow ?? BUBBLE_DIAL_DEFAULTS.bubbleGlow,
    onBubbleGlow: handlers.onBubbleGlow,
    bubbleTint: d.settings.bubbleTint ?? BUBBLE_DIAL_DEFAULTS.bubbleTint,
    onBubbleTint: handlers.onBubbleTint,
  }), [d.settings.projectorFocus, d.settings.bubbleGlow, d.settings.bubbleTint, handlers.onProjectorFocus,
    handlers.onBubbleGlow, handlers.onBubbleTint]);

  const hasFilm = d.filmSource !== 'none';
  const phoneMixer = useMemo(
    () => ({ settings: d.settings, onSetting: handlers.onSetting, hasFilm, hasMark: d.markLoaded, takes: mixTakes, backLook: backLookName, lookId: d.pinnedPresetId ?? d.activePresetId }),
    [d.settings, handlers.onSetting, hasFilm, d.markLoaded, mixTakes, backLookName, d.pinnedPresetId, d.activePresetId],
  );

  const setItems = useMemo(() => d.cues.map((c, index) => ({ index, name: c.name })), [d.cues]);
  const phoneMidiProps = useMemo<Omit<MidiPanelProps, 'onClose' | 'embed'>>(() => ({
    midi: midiSlice,
    presets: d.allPresets,
    setItems,
    activity: d.showActivity,
    onActivity: d.setShowActivity,
    onSetup: handlers.onMidiSetup,
    dawStatus: d.dawStatus,
  }), [midiSlice, d.allPresets, setItems, d.showActivity, d.setShowActivity, handlers.onMidiSetup, d.dawStatus]);

  const toolMidi = useMemo(() => toolMidiOf(d.midi, !!d.dawStatus?.on),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d.midi.enabled, d.dawStatus?.on, d.midi.learning, d.midi.map.bindings, d.midi.learn, d.midi.cancelLearn]);

  const toolProps = useMemo(() => ({
    tool: d.activeTool,
    onTool: handlers.onTool,
    toolAmount: d.toolAmounts[d.activeTool] ?? 1,
    onToolAmount: handlers.onToolAmount,
    toolMidi,
    amountOf,
    onAmountFor: handlers.onAmountFor,
    magnetSize: d.settings.magnetSize ?? 0.5,
    onMagnetSize: handlers.onMagnetSize,
  }), [d.activeTool, d.toolAmounts, handlers.onTool, handlers.onToolAmount, toolMidi, amountOf, handlers.onAmountFor, d.settings.magnetSize, handlers.onMagnetSize]);

  return {
    handlers,
    ccFor,
    toolMidi,
    toolProps,
    amountOf,
    screens,
    renderSection,
    status,
    savedLooks,
    savedSetsNames,
    performance,
    cuedLook,
    dyeBottles,
    behaviourBottles,
    swatches: DESK_SWATCHES,
    songNow,
    phonePlayDyes: PHONE_PLAY_DYES,
    phoneSave,
    phonePlayRecording,
    userLookIds,
    phoneDeskTabs,
    phoneOwnData,
    phoneSpin,
    phoneTilt,
    phoneNowPlaying,
    phoneShow,
    phoneReaction,
    phoneFilm,
    phoneFocus,
    phoneMixer,
    phoneMidiProps,
  };
}
export type { PhoneLook };
