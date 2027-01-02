import { PhonePads } from './PhonePads';
import { PhoneDawBridge } from './PhoneDawBridge';
import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getFlashGuardRule, subscribeFlashGuardRule } from '../../lib/flashGuard';
import { phoneStageEqual } from '../desk/deskEqual';
import { linkLine, tempoSourceName, type TempoLabel, type TempoReading } from '../../lib/tempo';
import type { MixTakes } from '../../lib/mixFade';
import {
  Magnet,
  Play, Pause, Microscope, EyeOff, Music, Palette, Hourglass, MoreHorizontal, ChevronDown,
  Settings, MessageSquare, Clapperboard, Circle, Square, BookOpen, Monitor, ImagePlus, Keyboard,
  Smartphone, Undo2, Shuffle, RotateCw, Trash2, Waves, SlidersVertical, Lightbulb,
  Laptop, Save, Video, User, LogIn, Cable, FlaskConical, Sliders, Camera, Download,
  Crosshair, LayoutGrid, Share2, Moon, Tv,
} from 'lucide-react';
import { soundSourcesFor } from '../SoundPanel';
import { isDesktopApp } from '../../lib/platform';
import { canUseHomeFeature } from '../../lib/tierGates';
import { AttentionGlyph, Slider, Segmented, LIT, LIVE } from '../ui';
import { makesText } from '../../lib/recordChoice';
import { ToolGlyph } from '../ui/ToolGlyph';
import { PhoneTipOrTiller } from './PhoneTipOrTiller';
import { PhoneClearFilm, type ClearFilmDials } from './PhoneClearFilm';
import { ACCOUNTS_ON, useSignedIn } from '../../lib/useSignedIn';
import { musicStirOf, withMusicStir } from '../../lib/stir';
import { glassSlideOf, withGlassSlide } from '../../lib/glassSlide';
import { plateScaleOf, scaleZoomOf } from '../../lib/plateScale';
import type { PlateScale } from '../../types';

/** Phone test ids kept per source so existing harnesses keep targeting them. */
const PHONE_SOUND_TEST_ID: Record<AudioSource, string> = {
  none: 'phone-sound-none',
  microphone: 'phone-sound-mic',
  system: 'phone-sound-system',
  daw: 'phone-sound-daw',
  file: 'phone-sound-file',
  drone: 'phone-sound-drone',
  simulated: 'phone-sound-band',
};

import { PhonePatches } from './PhonePatches';
import { PhoneShaker } from './PhoneShaker';
import { PhoneVortex } from './PhoneVortex';
import { PhoneSoapStretch } from './PhoneSoapStretch';
import { PhoneSoundEar } from './PhoneSoundEar';
import { SystemSoundNote } from '../SystemSoundNote';
import { InputLostNote } from '../InputLostNote';
import { InputFactsNote } from '../InputFactsNote';
import { useInputLost, inputLostWords } from '../../app/inputLostNow';
import { PhoneRecordExtras } from './PhoneRecordExtras';
import { VORTEX_ON_HOLD } from '../../lib/vortexHold';
import type { LiquidType, VisualizerSettings } from '../../types';
import { MixerPanel } from '../MixerPanel';
import { MidiPanel, type MidiPanelProps } from '../MidiPanel';
import { PhoneInkTitle } from './PhoneInkTitle';
import { PhoneReady } from './PhoneReady';
import { PhoneGadgets } from './PhoneGadgets';
import { GadgetsStopAll } from '../GadgetsList';
import { PhoneAddons } from './PhoneAddons';
import { PhoneCartridges } from './PhoneCartridges';
import { AddonsStopAll } from '../AddonsPanel';
import { PhoneBackup } from './PhoneBackup';
import { PhoneSaveForm, type ExistingLook } from './PhoneSaveForm';
import { PhoneTabsBody, type PhoneTabs, type PhoneSheetKey } from './PhoneTabsBody';
import { PhoneLookControls } from './PhoneLookControls';
import { PhoneSheet, SectionLabel, Tile, pinSlider } from './PhoneUi';
import { findPreset } from '../../presets';
import { PhoneRockStyle } from './PhoneRockStyle';
import { STACK_PAIRING_NOTE } from '../../lib/stackedLook';
import { LookChip, LookPicture } from '../ui/LookChip';
import { FavMark } from './PhoneFavorites';
import { isPackLocked } from '../../lib/tierGates';
import { TierLockBadge, openTierLock } from '../TierLock';
import { CrashReportButton } from '../CrashReportButton';
import { PanelGuard } from '../PanelGuard';
import { FeedbackPane } from '../settings/FeedbackPane';
import { VideoShelf, type VideoShelfProps } from '../VideoShelf';
import { SongScore, type SongScoreProps } from '../SongScore';
import { goRemote, goTvEar, isPhoneApp } from '../../lib/appLink';
import { canUseTvNear } from '../../lib/tvNear';
import { canShareClip, shareClip } from '../../lib/shareClip';
import { PhoneStatusStrip } from './PhoneStatusStrip';
import { buildStageStatus, type StageStatus } from '../desk/stageMode';
import type { ClipShape } from '../../lib/clipFrame';
import { TurnPhoneNote } from './TurnPhoneNote';
import { OscOutRow } from '../ui/OscOutRow';
import type { OscOutLabel } from '../../lib/oscOut';
import { useAccountShows, joinAccountShow } from '../../lib/accountShows';
import { TOOL_AMOUNT, TOOL_AMOUNT_MEANS } from '../../lib/toolAmount';
import { ToolAmountLearn, toolMidiOf } from '../ToolAmount';
import type { Track } from '../../lib/musicLibrary';
import { bottleSwatch, isClearLiquid, isNatural } from '../../lib/liquidColour';
import { SiteLink } from '../SiteLink';
import { Bottle, LiveBottle, SlideTray, StrobeRing, TapPad, TapeReels, VuMeter } from '../ui/Playful';
import { PicturePaletteButton } from '../PicturePaletteButton';

/**
 * ChromaGlass on a phone.
 *
 * The laptop's floating overlay, squeezed to a phone, covered the whole plate
 * with two columns and put the tools below the fold of one of them: you could
 * see the show or reach the controls, not both. This is laid out for a thumb
 * instead. The plate is the whole screen and is the instrument: every finger
 * on it is a hand in the liquid, with whatever tool is in the dock. The dock
 * holds the nine tools, always in reach at the bottom, and everything else is
 * one tap away in a sheet that comes up over the lower part of the plate and
 * goes again: the bottles and colours, the looks, the sound, the play
 * controls, the mixer, and the rest.
 *
 * What a phone does that a laptop cannot is also here. Several fingers paint
 * at once (LiquidVisualizer's extra hands). On the closeup two fingers are the
 * camera, pinched for the magnification and moved for the aim. And Tilt makes
 * the phone the dish: tip it and the liquid runs downhill (lib/phone.ts).
 *
 * It is the same app, not a copy of it: every control here calls the handler
 * the desks and the overlay call, so a look, a colour or a tool chosen on the
 * phone is the same look, colour or tool anywhere else. Nothing is added to
 * the settings; the phone is a new hand, not a new knob.
 *
 * Sizes follow the design system's touch rules (ui/index.tsx): nothing to
 * press under 48 pixels, sliders with the touch track and handle.
 */

export type PhoneTool = 'dropper' | 'spray' | 'splatter' | 'pour' | 'streak' | 'blow' | 'press' | 'finger' | 'magnet' | 'spin' | 'rings' | 'stirbar';

const ALL_TOOLS: { id: PhoneTool; label: string }[] = [
  { id: 'dropper', label: 'Drop' },
  { id: 'spray', label: 'Spray' },
  { id: 'splatter', label: 'Splat' },
  { id: 'pour', label: 'Pour' },
  { id: 'streak', label: 'Streak' },
  { id: 'blow', label: 'Blow' },
  { id: 'press', label: 'Press' },
  { id: 'finger', label: 'Finger' },
  { id: 'magnet', label: 'Magnet' },
  // The dish under the finger (PLAN §22): go round the middle and it turns.
  { id: 'spin', label: 'Spin' },
  { id: 'rings', label: 'Rings' },
  // A spinning bar under the finger (PLAN 47f): hold and it turns, folding the dye round it.
  { id: 'stirbar', label: 'Stir bar' },
];
/** The dock's tools: Rings is left out while Vortex Rings is on hold (lib/vortexHold.ts, PLAN 56-1k), and the Stir bar took its place, so the landscape row is twelve, the bottle included. */
const TOOLS = VORTEX_ON_HOLD ? ALL_TOOLS.filter(t => t.id !== 'rings') : ALL_TOOLS;

export interface PhoneLook {
  id: string;
  name: string;
  description?: string;
  group: string;
  swatch: string;
}

type SheetName = PhoneSheetKey;
export type { PhoneTabs };
type AudioSource = 'none' | 'microphone' | 'system' | 'file' | 'simulated' | 'drone' | 'daw';

export interface PhoneStageProps {
  // The look
  lookName: string | null;
  lookSwatch: string;
  looks: PhoneLook[];
  activeLookId: string | null;
  /** The look on stage's place in `looks`, which way the slide tray clicks (PLAN 35g). */
  lookSlot?: number | null;
  onLook: (id: string) => void;
  onRandomLook: () => void;
  onRevert: (() => void) | null;
  /**
   * Save the current settings as a new preset under a name, the desk's Save
   * on the phone. It lands under Yours in this same sheet.
   */
  onSaveLook?: (name: string, description?: string, forSong?: boolean) => void;
  /** The name the save field starts with. */
  saveSuggestion?: string;
  /** Currently open user look, when saving can overwrite it directly (H4-16). */
  replaceName?: string | null;
  onReplace?: () => void;
  /** Track playing now, so the saved look can bind to it. */
  songName?: string | null;
  /** User-saved looks checked for duplicate-name collisions. */
  existingLooks?: ExistingLook[];
  onReplaceExisting?: (id: string) => void;
  /** Ids of user-created looks for delete/export actions in the Looks sheet. */
  userLookIds?: Set<string>;
  onDeleteLook?: (id: string) => void;
  onExportLook?: (id: string) => void;
  /**
   * The back plate's own look (PLAN.md §16a): a look sent to the back plate
   * alone, what it is on (null while it follows the front), and the way back
   * to twins. The desk's To Back Plate, as a switch at the top of the looks
   * sheet, because on a phone the list is the cue.
   */
  onBackLook?: (id: string) => void;
  backLook?: string | null;
  onBackFollowsFront?: () => void;
  // The hand
  tool: PhoneTool;
  onTool: (t: PhoneTool) => void;
  amount: number;
  onAmount: (v: number) => void;
  // The bottles
  liquids: LiquidType[];
  selectedLiquidId: string;
  /** What is left of the Dye Budget, 0 to 1, for the bottle in hand. */
  dyeRoom?: () => number;
  onLiquid: (id: string) => void;
  dyeColors: readonly string[];
  onDyeColor: (hex: string) => void;
  palettes: { name: string; colours: string[] }[];
  paletteLock: number | null;
  onPalette: (index: number | null) => void;
  onImageDye: () => void;
  onVideoDye: () => void;
  /** A picture or video file's colours as the palette (usePaletteLock, PLAN 43d): the desk's own call. */
  onPicturePalette?: (file: File) => Promise<string | null>;
  /** The video loaded, played or poured (VideoShelf, PLAN 14ag). */
  video?: VideoShelfProps;
  // Playing
  playing: boolean;
  onPlay: () => void;
  evolving: boolean;
  onEvolve: (on: boolean) => void;
  evolveSpeed: number;
  onEvolveSpeed: (v: number) => void;
  layers: number;
  activeLayer: number;
  onLayer: (i: number) => void;
  /** Put a back layer on this look (there are at most two). */
  onAddLayer: () => void;
  /** Take the back layer off; absent while the back plate has a look of its own. */
  onRemoveLayer?: () => void;
  onClear: () => void;
  onDrain: () => void;
  onSpin: () => void;
  onLucky: () => void;
  /*
    Auto Spin (PLAN §22): the dish's own motor, Off, Rate or Tempo, its rate
    in rev/min (signed: the sign is the way round) and, in Tempo, the beats
    a turn. On the Play sheet beside the flick, since a turning dish is
    something played, not set up.
  */
  spin: { auto: number; rpm: number; beats: number; /** The tempo the dish's Tempo mode is lit by, bpm, or 0. */ bpm: number; onChange: (patch: Partial<VisualizerSettings>) => void };
  // The closeup: two discrete scales (Regular / Macro) with a 1..2× zoom in each (PLAN 58-1).
  plateScale?: PlateScale;
  onPlateScale?: (scale: PlateScale) => void;
  zoom: number;
  onZoom: (zoom: number) => void;
  camera: 'hold' | 'follow' | 'auto';
  onCamera: (c: 'hold' | 'follow' | 'auto') => void;
  /** Auto's cut, "5s" (`shotLabel`, lib/macroCamera.ts), named on its button so it reads apart from Follow (QA-11). */
  cameraShot?: string;
  // Tilt
  tilt: { supported: boolean; on: boolean; refused: boolean; silent: boolean; onToggle: () => void };
  // Sound
  audioSource: AudioSource;
  onAudioSource: (s: AudioSource) => void;
  onMusicFile: () => void;
  tracks: readonly Track[];
  nowPlaying: { name: string; src: string | null } | null;
  musicPlaying: boolean;
  onToggleMusic: () => void;
  onTrack: (t: Track) => void;
  soundDrive: number;
  onSoundDrive: (v: number) => void;
  /** The song's shape in a word (lib/songShape.ts): "drop", "build 40%", "breakdown", or empty while it simply plays. */
  songLine: string;
  /*
    The score (PLAN 28h): the song the show has heard as a lane of sections,
    its show's cues on it, and the nudge. On the Play sheet under the show's
    tile, because watching the show against the song and nudging it back into
    step is playing the show; the same component the desk's Score panel draws,
    at the phone's sizes.
  */
  score?: SongScoreProps;
  /**
   * Following a known song's map by ear (PLAN.md 28g-2, lib/followedPlace.ts
   * `followLine`): which song, and how sure; null with no map to follow.
   */
  mapLine: string | null;
  /** Listening but hearing nothing (hooks/useAudioAnalyzer.ts): the dock's dot turns amber and the sound sheet says so. */
  deaf: boolean;
  /** The plate's volume, 0 to 100, or null with no ear: what the VU needle in the Sound sheet is moved by. */
  readLevel: () => number | null;
  /** The tempo source: where the tempo comes from, a tap, and the reading the beat light polls. */
  tempo: TempoLabel;
  onTap: () => void;
  /** Ableton Link on or off at the show server, offered while one is there (PLAN.md 13.5-link). */
  onLink?: (on: boolean) => void;
  /** Live's play and stop move the Sequence (13.5-link-transport), as on the desk. */
  onLinkTransport?: (on: boolean) => void;
  /** OSC out at the show server (PLAN.md 13.5-osc), the desk's own row at a phone's size; null until a server is there. */
  oscOut?: OscOutLabel | null;
  onOscOut?: (on: boolean, target?: string) => boolean;
  readTempo: () => TempoReading | null;
  /*
    The show from the phone: Light Show Night, the paced sequence played like
    the filmed shows (lib/scenePacing.ts), started and stopped from a tile on
    the Play sheet; and how far its scenes follow the song (Follow the Song,
    lib/scenePacing.ts "Following the song"), beside the song's line on the
    Sound sheet, where the thing it follows is named.
  */
  show: {
    running: boolean;
    /** A sequence is loaded and paused: the tile resumes it rather than replacing it. */
    paused: boolean;
    name: string | null;
    /** The running sequence plays its stages as scenes (Pacing up), so the scene wording is true of it. */
    scenes: boolean;
    onToggle: () => void;
  };
  songFollow: number;
  onSongFollow: (v: number) => void;
  /*
    Accent the One (lib/barGrid.ts): the kick's press by its place in the
    bar, on the Sound sheet under Follow the Song, with what the bar grid
    knows printed under it, since the setting waits on that.
  */
  beatAccent: number;
  onBeatAccent: (v: number) => void;
  /**
   * Fingering, on the Press tool's own Amount panel: how far the glass
   * breaks into fingers as it lifts (lib/squish.ts). The desk has it on the
   * Show sheet; on the phone it sits where a finger already is when it
   * presses, so pressing and trying the lift is one reach.
   */
  fingering: number;
  onFingering: (v: number) => void;
  /*
    And the glass under the Press, beside Fingering: Thin Gap (PLAN §18a),
    with which a press pushes the liquid out from under the palm and the
    glass draws it back as it lifts, and Press Lift, how fast the glass
    comes back up and so how fast the liquid returns. The desk has both on
    the settings sheet's Physics; here they sit under the finger that
    presses, so a press, a let go and the speed of the return are one reach.
  */
  thinGap: number;
  onThinGap: (v: number) => void;
  pressLift: number;
  onPressLift: (v: number) => void;
  /**
   * Magnet Size, on the Magnet's own Amount panel (lib/magnetSize.ts): how
   * far the magnet under the finger reaches, a coin to a palm. Beside the
   * pull, as the desk's Magnet options have it.
   */
  magnetSize: number;
  onMagnetSize: (v: number) => void;
  /**
   * Ben-Day Dots (wgsl/plate.ts benDay): the plate printed as a comic, the
   * Roy look's own control. On the Looks sheet when it opens on a printed
   * plate, because it is part of the look rather than a hand.
   */
  benDay: number;
  onBenDay: (v: number) => void;
  /**
   * The reaction (PLAN §26): Pattern along Pearson's map (spots to
   * labyrinth), the stripe's Width, and Turing Print, starch in the dish so
   * the pattern prints black on the lamp (26d). On the Looks sheet when it
   * opens on a look with the reaction running, as Ben-Day is, because they
   * are the look's own rather than a hand's.
   */
  reaction: { on: boolean; pattern: number; width: number; print: number; ink: number; drift: number };
  onReaction: (patch: Partial<Pick<VisualizerSettings, 'chemistryPattern' | 'chemistryWidth' | 'turingPrint' | 'turingInk' | 'turingDrift'>>) => void;
  /**
   * Lamp Ground (PLAN 18b): what the dye is seen on, black or the lamp
   * shining up through it. On the Looks sheet, always: it turns a look
   * over, and a thumb on the phone picks the ground as it picks the look.
   */
  lampGround: number;
  onLampGround: (v: number) => void;
  /**
   * Two Projectors (PLAN 18b-10): each plate has its own overhead projector
   * aimed at the screen, so its clear parts throw its lamp onto the screen
   * and wash the other plate's colour. On the Looks sheet beside Lamp Ground.
   */
  twoProjectors: number;
  onTwoProjectors: (v: number) => void;
  /**
   * Projector Focus (PLAN 18e): where the projector lens's focal plane sits
   * across the liquid layer. 0.5 is the layer in focus, today's look; either
   * way the shadowgraph's Becke doublet appears at every front, bright on one
   * side and dark on the other, and swaps sides through focus. A focus ring
   * is a thing played at the projector, so it sits on the Looks sheet beside
   * the lamp's two controls.
   */
  projectorFocus: number;
  onProjectorFocus: (v: number) => void;
  /** Bubble Glow (PLAN 38h-16ap): how far past the liquid the lens is focused as the bubbles see it, so each one's bent light shows. */
  bubbleGlow: number;
  onBubbleGlow: (v: number) => void;
  /** Bubble Tint (PLAN 38h-16bk): how much of the dyed liquid a bubble leaves on the glass, so its middle is not the bare lamp. */
  bubbleTint: number;
  onBubbleTint: (v: number) => void;
  /**
   * Clear Film (PLAN §20b): a clear oil film over the dish that tears into
   * lace. On the Dye sheet, under the bottles, because it is a liquid
   * poured: the Oil and Alcohol bottles then thicken it and punch holes in it.
   * With its dye (PLAN 20b-13) beside it, so the settings come as one piece.
   */
  film: ClearFilmDials;
  onFilm: (patch: Partial<VisualizerSettings>) => void;
  // Slosh: how far a tilt sloshes the liquid (lib/slosh.ts), beside the Tilt tile.
  slosh: number;
  onSlosh: (v: number) => void;
  barLine: string;
  /*
    The mixer (lib/mixer.ts): the same panel the desk and the settings sheet
    draw, at the phone's sizes, so the order and the grades are one thumb
    away like everything else here.
  */
  mixer: { settings: VisualizerSettings; onSetting: (patch: Partial<VisualizerSettings>) => void; hasFilm: boolean; hasMark: boolean; takes?: MixTakes; backLook?: string | null; lookId?: string | null };
  // The rest
  onSettings: () => void;
  onSongs: () => void;
  onGuide: () => void;
  onShortcuts?: () => void;
  recording: { supported: boolean; on: boolean; seconds: number; onToggle: () => void; choice: { video: boolean; take: boolean }; onChoice: (c: { video: boolean; take: boolean }) => void; shape: ClipShape; onShape: (s: ClipShape) => void; take: { blob: Blob; filename: string; url: string } | null };
  onHide: () => void;
  onFullLayout: () => void;
  /** The desk's tabs, on the phone (More → Tabs). */
  deskTabs?: PhoneTabs;
  /** Back to Play (PhonePlay.tsx), the listening screen a phone opens on. */
  onPlayScreen?: () => void;
  onOpenAccount?: () => void;
  onMoreOpen?: (open: boolean) => void;
  ambientMode?: boolean;
  onAmbientMode?: (on: boolean) => void;
  /** Desk MIDI & Learn props rendered inside the phone's MIDI sub-sheet (H4-12). */
  midiProps?: Omit<MidiPanelProps, 'onClose' | 'embed'>;
  /** Which flash-guard rule is currently holding the wall back ('flash' or 'red'), or null while it is not (14r: status line only, no control on the phone). */
  flashRule?: 'flash' | 'red' | null;
  stageStatus?: StageStatus;
}

export const PhoneStage = memo(function PhoneStage(p: PhoneStageProps) {
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const onMoreOpenRef = useRef(p.onMoreOpen);
  onMoreOpenRef.current = p.onMoreOpen;
  const moreOpen = sheet === 'more';
  useEffect(() => {
    onMoreOpenRef.current?.(moreOpen);
    return () => { onMoreOpenRef.current?.(false); };
  }, [moreOpen]);
  const signedIn = useSignedIn();
  const signedOut = ACCOUNTS_ON && !signedIn;
  const liveRule = useSyncExternalStore(subscribeFlashGuardRule, getFlashGuardRule, getFlashGuardRule);
  const heldRule = p.flashRule !== undefined ? p.flashRule : liveRule;
  const [amountOpen, setAmountOpen] = useState(false);
  const [shelfOpen, setShelfOpen] = useState(false);
  const close = () => setSheet(null);
  /** Where a look picked in the looks sheet goes: the whole plate, or the back plate alone. */
  const [lookTo, setLookTo] = useState<'all' | 'back'>('all');
  /** The Looks sheet's name field, while a save is being named; null when it is not. */
  const [saveName, setSaveName] = useState<string | null>(null);
  const open = (s: SheetName) => { setAmountOpen(false); setSaveName(null); setSheet(cur => (cur === s ? null : s)); };
  const livePhoneRef = useRef({ open, onTool: p.onTool });
  livePhoneRef.current = { open, onTool: p.onTool };
  const openSheet = useCallback((s: SheetName) => livePhoneRef.current.open(s), []);
  const onOpenLooks = useCallback(() => livePhoneRef.current.open('looks'), []);
  const onOpenSound = useCallback(() => livePhoneRef.current.open('sound'), []);
  const onToggleZoom = useCallback(() => setZoomOpen(o => !o), []);
  const onToolTap = useCallback((id: PhoneTool, on: boolean) => {
    // Tapping the tool already in hand opens its Amount: the strength a mouse cannot give, one tap from the tool.
    if (on) { setAmountOpen(v => !v); setSheet(null); return; }
    livePhoneRef.current.onTool(id);
    setAmountOpen(false);
  }, []);
  const liquid = p.liquids.find(l => l.id === p.selectedLiquidId);
  const activeScale = plateScaleOf({ plateScale: p.plateScale, macroZoom: p.zoom });
  const zoomInMode = scaleZoomOf({ plateScale: activeScale, macroZoom: p.zoom });
  const zoomed = activeScale === 'macro' || p.zoom > 1.05;
  /*
    The Macro Zoom's row, opened by the microscope at the top. That button used
    to be the closeup's on/off (4x in, the plate out); the owner asked for the
    Close-up button gone everywhere (2026-11-14), the zoom being the one way in
    and out, so here it opens the zoom itself rather than standing in for it.
    A pinch still sets the zoom once in; the row is how a phone gets in at all,
    and back to the whole plate in one drag.
  */
  const [zoomOpen, setZoomOpen] = useState(false);

  /*
    The camera's hint, for a few seconds after the closeup comes in: the one
    gesture here nobody would guess, and the one that stops two fingers
    painting, which they do everywhere else.
  */
  const [zoomHint, setZoomHint] = useState(false);
  useEffect(() => {
    if (!zoomed) { setZoomHint(false); return; }
    setZoomHint(true);
    const t = setTimeout(() => setZoomHint(false), 4000);
    return () => clearTimeout(t);
  }, [zoomed]);

  const accountShows = useAccountShows();
  const groups = [...new Set(p.looks.map(l => l.group))];
  const deskBrightness = Math.max(0.25, Math.min(1, p.mixer.settings.deskBrightness ?? 1));
  const chromeFilter = deskBrightness < 0.999 ? `brightness(${deskBrightness})` : undefined;
  const tiltNoSensor = !p.tilt.on && (p.tilt.refused || p.tilt.silent);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between"
      style={chromeFilter ? { filter: chromeFilter } : undefined}
      data-testid="phone-stage"
    >
      {/* ── Along the top: the look, and the three things a thumb reaches for mid-show ── */}
      {/*
        The row itself lets touches through to the plate; only its two
        buttons take them. The row was a full-width band of touch, so a
        finger anywhere across the top 65 px between the look and the three
        buttons landed on nothing: 12% of a 667×375 plate, measured by
        `npm run phone`'s plate share, which read 50% there with the
        two-row dock until the band went.
      */}
      <PhoneHeader
        activeLookId={p.activeLookId}
        lookSwatch={p.lookSwatch}
        lookName={p.lookName}
        lookSlot={p.lookSlot}
        signedOut={signedOut}
        audioOn={p.audioSource !== 'none'}
        zoomOpen={zoomOpen}
        zoomed={zoomed}
        playing={p.playing}
        onOpenLooks={onOpenLooks}
        onOpenSound={onOpenSound}
        onOpenAccount={p.onOpenAccount}
        onToggleZoom={onToggleZoom}
        onPlay={p.onPlay}
        onHide={p.onHide}
      />

      {zoomOpen && (
        <div className="pointer-events-auto mx-3 mt-2 rounded-xl border border-border-strong bg-surface/90 px-4 pb-2 pt-3 backdrop-blur-xl" data-testid="phone-zoom-panel">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-text-2">Scale</span>
            <Segmented
              value={activeScale}
              options={[['regular', 'Regular'], ['macro', 'Macro']]}
              onChange={(v) => p.onPlateScale?.(v as PlateScale)}
              testId="phone-scale"
              settingKey="plateScale"
            />
          </div>
          <Slider
            label="Zoom"
            value={zoomInMode}
            {...pinSlider('macroZoom', zoomInMode)}
            step={0.05}
            onChange={p.onZoom}
            touch
            testId="phone-zoom-slider"
          />
        </div>
      )}
      {zoomed && (
        <div className="pointer-events-auto mx-auto mt-2 flex flex-col items-center gap-2" data-testid="phone-camera">
          <div className="flex rounded-full border border-border-strong bg-black/55 p-0.5 backdrop-blur-xl" role="radiogroup" aria-label="Camera">
            {(['hold', 'follow', 'auto'] as const).map(c => (
              <button
                key={c}
                onClick={() => p.onCamera(c)}
                role="radio"
                aria-checked={p.camera === c}
                data-testid={`phone-camera-${c}`}
                className={`flex h-10 min-w-[64px] items-center justify-center gap-1.5 rounded-full px-3 text-[13px] capitalize ${p.camera === c ? LIT : 'text-text-2'}`}
              >
                {/* As on the desk's chip (QA-11): Follow is locked on one subject, Auto cuts. */}
                {c === 'follow' && <Crosshair size={14} aria-hidden />}
                {c}
                {c === 'auto' && p.cameraShot && <span className="normal-case opacity-70">· cuts {p.cameraShot}</span>}
              </button>
            ))}
          </div>
          {zoomHint && (
            <span className="rounded-full bg-black/60 px-3 py-1.5 text-[12px] text-text-2 backdrop-blur-xl">
              Pinch to zoom · two fingers move the camera
            </span>
          )}
        </div>
      )}

      {heldRule && (
        <div
          className="pointer-events-none mx-auto mt-1.5 rounded-full bg-black/60 px-3 py-1 text-[12px] text-text-2 backdrop-blur-xl"
          role="status"
          data-testid="phone-flash-guard-state"
        >
          {`Flash Limit holding (${heldRule})`}
        </div>
      )}

      <div className="flex-1" />

      {accountShows.length > 0 && !sheet && !amountOpen && (
        <div className="pointer-events-auto mx-3 mb-2 flex flex-col gap-1.5" data-testid="account-shows">
          {accountShows.map((show) => (
            <button
              key={show.id}
              type="button"
              onClick={() => joinAccountShow(show)}
              data-testid="account-show-join"
              data-cg-account-show={show.id}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-border-strong bg-surface/90 px-3.5 py-2 text-left text-[14px] font-medium text-text backdrop-blur-xl"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                <span className="truncate">{show.name}</span>
              </span>
              <span className="shrink-0 text-[13px] font-medium text-accent-text">Join show</span>
            </button>
          ))}
        </div>
      )}

      {/* ── The tool's Amount, when its button is tapped again ── */}
      {amountOpen && (
        <div
          className="pointer-events-auto mx-3 mb-2 min-h-0 overflow-y-auto overscroll-contain rounded-xl border border-border-strong bg-surface/90 px-4 pt-3 backdrop-blur-xl landscape:mb-1 landscape:py-1 landscape:[&_[data-slider]]:mb-0 landscape:[&_[data-slider]>.mb-2]:mb-0"
          data-testid="phone-amount"
        >
          {/* Side by side with MIDI Learn in landscape so the Amount panel never pushes the dock off a 390 px screen (8-tabs-b-2). */}
          <div className={`flex flex-col landscape:flex-row landscape:items-center landscape:gap-4 ${p.tool === 'press' || p.tool === 'magnet' ? 'landscape:mb-2' : ''}`}>
            <div className="min-w-0 flex-1">
              <Slider
                label={`${TOOLS.find(t => t.id === p.tool)?.label ?? ''} · ${TOOL_AMOUNT_MEANS[p.tool] ?? 'amount'}`}
                value={p.amount}
                min={TOOL_AMOUNT.min}
                max={TOOL_AMOUNT.max}
                step={TOOL_AMOUNT.step}
                onChange={p.onAmount}
                display={`${p.amount.toFixed(1)}×`}
                touch
                testId="phone-amount-slider"
              />
            </div>
            {p.midiProps && (
              <div className="shrink-0 landscape:[&>div]:mt-0">
                <ToolAmountLearn tool={p.tool} midi={toolMidiOf(p.midiProps.midi, !!p.midiProps.dawStatus?.on)} row testId="phone-amount-learn" />
              </div>
            )}
          </div>
          {/*
            The Press's three under its Amount: one under another in portrait,
            side by side in landscape, where four rows pushed the dock off the
            bottom of a phone held sideways (npm run phone).
          */}
          {p.tool === 'press' && (
            <div className="grid landscape:grid-cols-3 landscape:gap-x-3">
            <Slider
              label="Press · fingers as it lifts"
              value={p.fingering}
              {...pinSlider('fingering', p.fingering)}
              step={0.01}
              onChange={p.onFingering}
              touch
              testId="phone-press-fingering"
            />
            <Slider
              label="Press · thin gap"
              value={p.thinGap}
              {...pinSlider('thinGap', p.thinGap)}
              step={1}
              onChange={p.onThinGap}
              touch
              testId="phone-press-thin"
            />
            <Slider
              label="Press · glass lifts"
              value={p.pressLift}
              {...pinSlider('plateSpring', p.pressLift)}
              step={0.05}
              onChange={p.onPressLift}
              touch
              testId="phone-press-lift"
            />
            </div>
          )}
          {p.tool === 'magnet' && (
            <Slider
              label="Magnet · size"
              value={p.magnetSize}
              {...pinSlider('magnetSize', p.magnetSize)}
              step={0.05}
              onChange={p.onMagnetSize}
              touch
              testId="phone-magnet-size"
            />
          )}
        </div>
      )}

      {/*
        The dock. All nine tools in view at once, never scrolled: the first
        draft put them in one sliding row and three of the nine (Press,
        Finger, Magnet) were off the edge of a 390-pixel phone with nothing
        saying they were there. Five across in portrait, with the bottle in
        hand as the tenth; all ten and the sheets on one row in landscape,
        where height is what the plate is short of. One row only where it
        fits (wide-land, 800 px and up, in index.css): the ten tools share
        what the sheets' 264 px leave, 42 px each on a 740 px phone and 35
        on a 667, under a thumb's 48. Narrower, the ten tools take a row of
        their own (61 px each at 667) and the sheets the row under it. In
        landscape every row is the 48 px a thumb needs and no more, and the
        gaps are 4 px, since the second row costs the plate its height.

        Spin made it ten tools and the bottle (PLAN §22): six across in
        portrait, still two rows (59 px each at 390), and all eleven in a
        landscape row (55 px at 667). Beside the sheets they were 43 px at
        800 wide and 47 on an 844 phone, so the side-by-side row now starts
        at 860 (index.css), where all eleven have their 48.

        Rings made it eleven tools and the bottle (PLAN 56-1a): still two rows
        of six in portrait, all twelve in a landscape row (50 px at 667), and
        beside the sheets twelve need 620 px of the row, so the side-by-side
        row starts at 912 (index.css), 49 px each on a 932 phone.

        The Stir bar (PLAN 47f) is one more tool. Rings is on hold and out of
        the dock, so with the bar the landscape row is twelve again, the
        count the 912 breakpoint was measured for: the grid's columns follow
        the count (twelve, or thirteen once Rings comes back, which will need
        the breakpoint raised again). With eleven columns and twelve buttons
        the bottle wrapped to a row of its own, which cost the plate its
        height on every landscape phone and broke the one row at 912 and up.
      */}
      <PhoneDock
        tool={p.tool}
        amount={p.amount}
        liquidName={liquid?.name ?? null}
        liquidColour={liquid ? bottleSwatch(liquid).backgroundColor : '#fff'}
        dyeRoom={p.dyeRoom}
        sheet={sheet}
        evolving={p.evolving}
        tiltOn={p.tilt.on}
        audioOn={p.audioSource !== 'none'}
        deaf={p.deaf}
        recordingOn={p.recording.on}
        stageStatus={p.stageStatus ?? buildStageStatus({
          liveName: p.lookName ?? null,
          blackout: false,
          armedName: null,
          audioSource: p.audioSource,
          earDeaf: p.deaf,
          musicTrackTitle: p.nowPlaying?.name ?? null,
          musicPlaying: p.musicPlaying,
          bpm: p.spin.bpm,
          projectorMode: 'off',
          projectorLabel: null,
          wallPreviewHeld: false,
          filmCameraLost: false,
          missingCues: 0,
          engineStatus: null,
          flashRule: heldRule ?? null,
        })}
        onToolTap={onToolTap}
        onOpen={openSheet}
      />

      {/* ── The sheets ── */}
      {sheet === 'dye' && (
        <PhoneSheet title="Dye" onClose={close} testId="phone-sheet-dye" initialStop="half">
          <PanelGuard name="The Dye sheet" inline onClose={close}>
          {([
            ['Dye', p.liquids.filter(l => !l.behaviour)],
            ['Changes the plate', p.liquids.filter(l => l.behaviour)],
          ] as const).map(([label, group]) => group.length === 0 ? null : (
            <div key={label}>
              <SectionLabel>{label}</SectionLabel>
              <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={label}>
                {group.map(l => {
                  const on = l.id === p.selectedLiquidId;
                  return (
                    <button
                      key={l.id}
                      onClick={() => { p.onLiquid(l.id); p.onTool('dropper'); }}
                      role="radio"
                      aria-checked={on}
                      data-testid={`phone-liquid-${l.id}`}
                      className={`flex h-12 items-center gap-2.5 rounded-lg border px-3 text-left text-[14px] ${on ? LIT : 'border-border bg-elevated text-text-2'}`}
                    >
                      {/* The picked bottle leans and shows what is left of the budget; the others stand full. */}
                      {on
                        ? <LiveBottle colour={bottleSwatch(l).backgroundColor} read={p.dyeRoom} height={24} testId="phone-bottle-in-hand" />
                        : <Bottle colour={bottleSwatch(l).backgroundColor} level={1} height={24} />}
                      <span className="line-clamp-2 text-left leading-tight">{l.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {liquid?.description && <p className="mt-2 text-[13px] leading-snug text-muted" data-testid="phone-liquid-description">{liquid.description}</p>}

          {(liquid?.id === 'soap' || (p.mixer?.settings.soapBreakdown ?? 0) > 0.001) && p.mixer && (
            <div className="mt-3">
              <Slider label="Soap Breakdown" value={p.mixer.settings.soapBreakdown ?? 0} {...pinSlider('soapBreakdown', p.mixer.settings.soapBreakdown ?? 0)} step={0.01}
                onChange={v => p.mixer!.onSetting({ soapBreakdown: v })}
                touch testId="phone-soap-breakdown" />
            </div>
          )}

          {/* Alcohol Bursts (PLAN 42n-1) beside the Alcohol bottle, or wherever it is already up. */}
          {(liquid?.id === 'alcohol' || (p.mixer?.settings.alcoholBurst ?? 0) > 0.001) && p.mixer && (
            <div className="mt-3">
              <Slider label="Alcohol Bursts" value={p.mixer.settings.alcoholBurst ?? 0} {...pinSlider('alcoholBurst', p.mixer.settings.alcoholBurst ?? 0)} step={0.05}
                onChange={v => p.mixer!.onSetting({ alcoholBurst: v })}
                touch testId="phone-alcohol-burst" />
            </div>
          )}

          {/* Pool Depth (PLAN 47g): the water under a poured drop, so the drop drags it into a ring. */}
          {p.mixer && (
            <div className="mt-3">
              <Slider label="Pool Depth" value={p.mixer.settings.layerDepth ?? 0} {...pinSlider('layerDepth', p.mixer.settings.layerDepth ?? 0)} step={0.05}
                onChange={v => p.mixer!.onSetting({ layerDepth: v })}
                touch testId="phone-layer-depth" />
            </div>
          )}

          {p.mixer && (
            <div className="mt-3">
              <Slider label="Dry Time" value={p.mixer.settings.dryTime ?? 0} {...pinSlider('dryTime', p.mixer.settings.dryTime ?? 0)} step={5}
                onChange={v => p.mixer!.onSetting({ dryTime: v })}
                touch testId="phone-dry-time" />
            </div>
          )}

          <PhoneClearFilm film={p.film} lampGround={p.lampGround} onFilm={p.onFilm} />

          <SectionLabel>{liquid ? `${liquid.name}'s colour` : 'Colour'}</SectionLabel>
          {/*
            The bottle's own colour with no dye in it (lib/liquidColour.ts),
            as on the desk: what it pours until a dye is picked.
          */}
          {liquid?.own && (
            <button
              onClick={() => p.onDyeColor(liquid.own!)}
              role="radio"
              aria-checked={isNatural(liquid)}
              data-testid="phone-dye-natural"
              className={`mb-2 flex h-12 w-full items-center gap-2.5 rounded-lg border px-3 text-left text-[14px] ${isNatural(liquid) ? 'border-white text-text' : 'border-border bg-elevated text-text-2'}`}
            >
              <span
                className="h-5 w-5 shrink-0 rounded-full border-2 border-dashed border-white/40"
                style={isClearLiquid(liquid) ? { backgroundColor: 'transparent' } : { backgroundColor: liquid.own }}
              />
              Natural · {isClearLiquid(liquid) ? 'clear, no dye' : 'its own colour, no dye'}
            </button>
          )}
          <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Dye colour">
            {p.dyeColors.map(hex => {
              const on = !isNatural(liquid) && liquid?.color.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  onClick={() => p.onDyeColor(hex)}
                  aria-label={`Colour ${hex}`}
                  role="radio"
                  aria-checked={on}
                  className={`aspect-square min-h-[44px] rounded-full border-2 ${on ? 'border-white' : 'border-white/15'}`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>

          <SectionLabel>Palette</SectionLabel>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto cg-scroll px-4 pb-1" role="radiogroup" aria-label="Palette">
            <button
              onClick={() => p.onPalette(null)}
              role="radio"
              aria-checked={p.paletteLock == null}
              className={`h-12 shrink-0 rounded-lg border px-4 text-[13px] ${p.paletteLock == null ? LIT : 'border-border bg-elevated text-text-2'}`}
            >
              Auto
            </button>
            {p.palettes.map((pal, i) => (
              <button
                key={pal.name}
                onClick={() => p.onPalette(i)}
                role="radio"
                aria-checked={p.paletteLock === i}
                className={`flex h-12 shrink-0 items-center gap-2 rounded-lg border px-3 text-[13px] ${p.paletteLock === i ? LIT : 'border-border bg-elevated text-text-2'}`}
              >
                <span className="flex">
                  {pal.colours.slice(0, 4).map((c, j) => <span key={j} className="-ml-1 h-4 w-4 rounded-full border border-black/40 first:ml-0" style={{ backgroundColor: c }} />)}
                </span>
                <span className="whitespace-nowrap">{pal.name}</span>
              </button>
            ))}
          </div>

          {p.onPicturePalette && (
            <PicturePaletteButton
              onFile={p.onPicturePalette}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border bg-elevated text-[14px] text-text-2 disabled:opacity-60"
              testId="phone-picture-palette"
            >
              <Palette size={18} /> Palette from a picture or video
            </PicturePaletteButton>
          )}

          <button
            onClick={() => { p.onImageDye(); close(); }}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border bg-elevated text-[14px] text-text-2"
          >
            <ImagePlus size={18} /> A photo as dye
          </button>
          <button
            onClick={() => { p.onVideoDye(); close(); }}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border bg-elevated text-[14px] text-text-2"
          >
            <Video size={18} /> A video as dye
          </button>
          {/* The video loaded (PLAN 14ag), by this sheet's "A video as dye" or
              the Video section's Video file: not closed on a press, unlike the
              two above, since Play and Pour are each a toggle someone may want
              both of, and Pour's Stop is here too. */}
          {p.video?.name && (
            <div className="mt-4">
              <div className="mb-1.5 text-[12px] uppercase tracking-wider text-dim">Video in</div>
              <VideoShelf {...p.video} size="phone" prefix="phone-" mixOrder={p.mixer?.settings.mixOrder} filmRing={p.mixer?.settings.filmRing} onPlace={p.mixer ? patch => p.mixer!.onSetting(patch) : undefined} />
            </div>
          )}
          {p.deskTabs && (
            <button
              onClick={() => open('liquids')}
              data-testid="phone-dye-designer"
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border bg-elevated text-[14px] text-text-2 active:bg-active"
            >
              <FlaskConical size={18} /> Design or load liquids
            </button>
          )}
          </PanelGuard>
        </PhoneSheet>
      )}

      {sheet === 'looks' && (
        <PhoneSheet title="Looks" onClose={close} testId="phone-sheet-looks" initialStop="half">
          <PanelGuard name="The Looks sheet" inline onClose={close}>
          <div className={`grid gap-1.5 ${[p.onRevert, p.onSaveLook].filter(Boolean).length === 2 ? 'grid-cols-3' : [p.onRevert, p.onSaveLook].some(Boolean) ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <Tile icon={Shuffle} label="Random look" onPress={() => { p.onRandomLook(); close(); }} testId="phone-random-look" />
            {p.onRevert && <Tile icon={Undo2} label="Back" onPress={() => { p.onRevert?.(); close(); }} testId="phone-revert" />}
            {/* The desk's Save, here: a new look from what is on the plate,
                under a name, listed under Yours below as soon as it is saved. */}
            {p.onSaveLook && <Tile icon={Save} label="Save" on={saveName !== null} onPress={() => setSaveName(n => (n === null ? (p.saveSuggestion ?? 'My look') : null))} testId="phone-save-look" />}
          </div>
          {saveName !== null && p.onSaveLook && (
            <div className="mt-2">
              <PhoneSaveForm
                value={saveName}
                onValueChange={setSaveName}
                replaceName={p.replaceName}
                onReplace={p.onReplace}
                songName={p.songName}
                existingLooks={p.existingLooks}
                onReplaceExisting={p.onReplaceExisting}
                onSave={(name, desc, forSong) => p.onSaveLook?.(name, desc, forSong)}
                onDone={() => setSaveName(null)}
                prefix="phone"
                ariaLabel="Name for the new look"
              />
            </div>
          )}
          <PhoneLookControls
            lampGround={p.lampGround}
            onLampGround={p.onLampGround}
            twoProjectors={p.twoProjectors}
            onTwoProjectors={p.onTwoProjectors}
            projectorFocus={p.projectorFocus}
            onProjectorFocus={p.onProjectorFocus}
            bubbleGlow={p.bubbleGlow}
            onBubbleGlow={p.onBubbleGlow}
            bubbleTint={p.bubbleTint}
            onBubbleTint={p.onBubbleTint}
            benDay={p.benDay}
            onBenDay={p.onBenDay}
            reaction={p.reaction}
            onReaction={p.onReaction}
            mixer={p.mixer}
          />
          {/* The second projector's look routing (§16a) is temporarily hidden per user request */}
          {groups.map(g => (
            <div key={g}>
              <SectionLabel>{g}</SectionLabel>
              {g === 'Stacked' && <p className="px-1 pb-2 text-[13px] leading-snug text-text-2" data-testid="phone-stack-note">{STACK_PAIRING_NOTE}</p>}
              {/*
                Round chips, a picture of each look (PLAN 34b-6, the phone's
                half of the desk's chips): a tap sends it, a long press tells
                its name as a phone's home screen does, and the name is
                printed under it since 34b-6c.
              */}
              {/*
                Not a radiogroup yet (QA-33b-5b): the chosen look is told only by
                its live ring's hue, and `npm run switches` holds a pick-one row
                to a cue that lights (a luminance lift), which a red ring beside
                white ones is not, and clicking a look closes the sheet, so the
                check cannot read it chosen and then unchosen either. As a
                pressed chip, as before QA-33b-5, it is read the way it was.
              */}
              {/*
                Named (PLAN 34b-6c, the owner 2026-12-14, the desk's Cues
                with it): the name printed under each chip, which a long press
                had to be asked for, in a grid of equal cells centred on the
                sheet, cells at least 88 px so a saved look's Save and Delete,
                two 44 px targets side by side under its name, never reach the
                next look's (at 80 px cells, four to a row, they overlapped on
                a 375 px phone): three to a row on a 390 or 375 px phone, the
                chips 64 px.
              */}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] justify-items-center gap-x-1 gap-y-3 px-1 py-1">
                {p.looks.filter(l => l.group === g).map(l => {
                  const on = l.id === p.activeLookId;
                  const own = p.userLookIds?.has(l.id);
                  const locked = isPackLocked(findPreset(l.id)?.pack);
                  return (
                    <div key={l.id} className="flex w-full min-w-0 flex-col items-center gap-1">
                    <LookChip
                      key={l.id}
                      lookId={l.id}
                      name={l.name}
                      swatch={l.swatch}
                      fadeLookId={l.id}
                      size={64}
                      labelled
                      state={on ? 'live' : 'idle'}
                      pressed={on}
                      title={l.description ? `${l.name}: ${l.description}` : l.name}
                      onClick={() => {
                        // The switch is for one look: it goes back to Whole plate
                        // once that look is sent, so a pick an hour later is not
                        // sent to the back plate by a switch nobody remembers.
                        // A pack's look without the pack opens the lock/account sheet (PLAN 45a, 49j).
                        if (locked) openTierLock('moire', { itemName: l.name });
                        else if (lookTo === 'back' && p.onBackLook) { p.onBackLook(l.id); setLookTo('all'); }
                        else p.onLook(l.id);
                        close();
                      }}
                      testId={`phone-look-${l.id}`}
                    >
                      {/* A pack's look without the pack wears the lock its row wore (PLAN 49j), over the chip's foot. */}
                      {locked && <TierLockBadge label="Pro" className="pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 text-[11px]" />}
                      <FavMark id={l.id} name={l.name} />
                    </LookChip>
                      {own && (p.onExportLook || p.onDeleteLook) && (
                      <div className="flex">
                      {p.onExportLook && (
                        <button
                          type="button"
                          onClick={() => p.onExportLook?.(l.id)}
                          aria-label={`Save ${l.name} to a file`}
                          data-testid={`phone-look-export-${l.id}`}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-elevated text-text-2 active:bg-active"
                        >
                          <Download size={16} />
                        </button>
                      )}
                      {p.onDeleteLook && (
                        <button
                          type="button"
                          onClick={() => { if (window.confirm(`Delete saved look “${l.name}”?`)) p.onDeleteLook?.(l.id); }}
                          aria-label={`Delete ${l.name}`}
                          data-testid={`phone-look-delete-${l.id}`}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-elevated text-text-2 active:bg-active"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                      </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          </PanelGuard>
        </PhoneSheet>
      )}

      {sheet === 'sound' && (
        <PhoneSheet title="Sound" onClose={close} testId="phone-sheet-sound" initialStop="half">
          <PanelGuard name="The Sound sheet" inline onClose={close}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-[13px] leading-snug text-muted">What the plate listens to. It moves with whatever is playing.</p>
            <VuMeter read={p.readLevel} listening={p.audioSource !== 'none'} deaf={p.audioSource !== 'none' && p.deaf} width={72} />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {soundSourcesFor(isDesktopApp()).map(s => {
              const on = s.id === 'file' ? p.audioSource === 'file' && !p.nowPlaying?.src : p.audioSource === s.id;
              const locked = s.id === 'daw' && !canUseHomeFeature();
              return (
                <Tile
                  key={s.id}
                  icon={s.icon}
                  label={s.label}
                  on={on}
                  disabled={locked && !on}
                  title={locked ? 'Part of Home' : undefined}
                  note={locked ? 'Home' : undefined}
                  onPress={() => {
                    if (s.id === 'file') { p.onMusicFile(); return; }
                    if (s.id === 'none') { p.onAudioSource('none'); return; }
                    p.onAudioSource(p.audioSource === s.id ? 'none' : s.id);
                  }}
                  testId={PHONE_SOUND_TEST_ID[s.id]}
                />
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setShelfOpen(v => !v)}
            aria-expanded={shelfOpen}
            data-testid="phone-sound-shelf"
            className={`mt-2 flex min-h-[48px] w-full items-center justify-between rounded-lg border px-3 text-left text-[13px] transition-colors ${
              shelfOpen ? LIT : 'border-border bg-elevated text-text-2 active:bg-active'
            }`}
          >
            <span>The shelf</span>
            <span className={`flex items-center gap-1.5 text-[12px] ${shelfOpen ? 'text-on-lit' : 'text-muted'}`}>
              {p.tracks.length} tracks
              <ChevronDown size={16} className={`transition-transform ${shelfOpen ? 'rotate-180' : ''}`} />
            </span>
          </button>
          {p.nowPlaying && (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-border bg-elevated p-2" data-testid="phone-now-playing">
              <button onClick={p.onToggleMusic} aria-label={p.musicPlaying ? 'Pause the music' : 'Play the music'} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                {p.musicPlaying ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
              </button>
              <span className="min-w-0 flex-1 truncate text-[14px] text-text">{p.nowPlaying.name}</span>
            </div>
          )}
          {shelfOpen && (
            <div className="mt-2 flex flex-col gap-1" role="radiogroup" aria-label="The shelf" data-testid="phone-shelf">
              {p.tracks.map(t => (
                <button
                  key={t.src}
                  onClick={() => p.onTrack(t)}
                  role="radio"
                  aria-checked={p.nowPlaying?.src === t.src}
                  className={`flex min-h-[52px] flex-col justify-center rounded-lg px-3 text-left ${p.nowPlaying?.src === t.src ? LIT : 'active:bg-active'}`}
                >
                  <span className={`text-[14px] ${p.nowPlaying?.src === t.src ? 'text-accent-text' : 'text-text'}`}>{t.title}</span>
                  <span className="text-[12px] text-dim">{t.artist} · {t.licence}</span>
                </button>
              ))}
            </div>
          )}
          {/*
            What the show hears of the song's shape, the same word the desk's
            status line carries: its builds, drops and breakdowns, live. Only
            while something is being listened to, since with no sound there is
            no song to have a shape.
          */}
          {p.audioSource !== 'none' && p.deaf && (
            <p className="mt-3 text-[13px] leading-snug text-warn" role="status" data-testid="phone-sound-deaf">
              Not hearing anything: the sound has stopped arriving. Tap the plate to wake it, or pick the source again.
            </p>
          )}
          <SystemSoundNote className="mt-3 text-[13px]" testId="phone-sound-system-unheard" />
          <InputLostNote className="mt-3 text-[13px]" testId="phone-sound-input-lost" />
          {p.audioSource === 'microphone' && <InputFactsNote className="mt-3 text-[13px]" testId="phone-sound-input-facts" />}
          {p.audioSource !== 'none' && (
            <p className="mt-3 text-[13px] leading-snug text-muted" data-testid="phone-song-shape">
              {p.songLine ? <>The song: <span className="text-text">{p.songLine}</span></> : 'Listening for builds, drops and breakdowns.'}
            </p>
          )}
          {/*
            The desk's track panel says the same under its playhead: whether
            the show reads the song's map where the band is heard to be, or,
            unsure, follows the song's shape above.
          */}
          {p.audioSource !== 'none' && p.mapLine && (
            <p className="mt-2 text-[13px] leading-snug text-muted" role="status" data-testid="phone-song-map">{p.mapLine}</p>
          )}
          {p.audioSource !== 'none' && (
            <div className="mt-3">
              <Slider label="Follow the song" value={p.songFollow} {...pinSlider('songFollow', p.songFollow)} step={0.01} onChange={p.onSongFollow}
                disabled={!p.show.running} touch testId="phone-song-follow" />
              <p className="-mt-3 text-[12px] leading-snug text-dim" data-testid="phone-song-follow-says">
                {p.show.running
                  ? 'The show holds still through a build and throws its big move on the drop.'
                  : 'Moves the auto show with the song: start one from Motion.'}
              </p>
            </div>
          )}
          {p.audioSource !== 'none' && (
            <div className="mt-3">
              <Slider label="Accent the one" value={p.beatAccent} {...pinSlider('beatAccent', p.beatAccent)} step={0.01} onChange={p.onBeatAccent}
                touch testId="phone-beat-accent" />
              <p className="-mt-3 text-[12px] leading-snug text-dim" data-testid="phone-beat-accent-says">
                {p.barLine ? `${p.barLine}.` : 'Listening for the beat.'}
              </p>
            </div>
          )}
          {p.score && (
            <>
              <SectionLabel>The song</SectionLabel>
              <SongScore {...p.score} touch />
            </>
          )}
          <SectionLabel>Tap the tempo</SectionLabel>
          <div className="flex items-stretch gap-2" data-testid="phone-tempo">
            <TapPad tempo={p.tempo} read={p.readTempo} onTap={p.onTap} touch />
          </div>
          <p className="mt-1 text-[12px] leading-snug text-dim" data-testid="phone-tempo-says">
            {p.tempo.source ? `${p.tempo.bpm} bpm, ${p.tempo.source === 'clock' ? 'from MIDI clock' : p.tempo.source === 'link' ? 'from Ableton Link' : tempoSourceName(p.tempo.source)}. Four taps give a good one.` : 'Listening for the tempo. Two taps give one, four give a good one.'}
          </p>
          {/* Link, where a show server is there to join it: the Mac app at a phone's width. */}
          {p.tempo.link?.available && p.onLink && (
            <div className="mt-2 flex items-center gap-3">
              <button
                onClick={() => p.onLink?.(!p.tempo.link?.on)}
                aria-pressed={p.tempo.link.on}
                data-testid="phone-tempo-link"
                className={`min-h-11 flex-none rounded-xl border px-4 text-[14px] font-medium ${p.tempo.link.on ? LIT : 'border-white/10 bg-white/5'}`}
              >
                Link
              </button>
              <span className="text-[12px] leading-snug text-dim">{linkLine(p.tempo.link)}</span>
              {p.tempo.link.on && p.onLinkTransport && (
                <button
                  onClick={() => p.onLinkTransport?.(!p.tempo.link?.follows)}
                  aria-pressed={!!p.tempo.link.follows}
                  data-testid="phone-tempo-link-transport"
                  className={`ml-auto min-h-11 flex-none rounded-xl border px-4 text-[14px] font-medium ${p.tempo.link.follows ? LIT : 'border-white/10 bg-white/5'}`}
                >
                  Play/Stop
                </button>
              )}
            </div>
          )}
          {p.oscOut && p.onOscOut && (
            <div className="mt-2"><OscOutRow oscOut={p.oscOut} onOscOut={p.onOscOut} touch testId="phone-osc-out" /></div>
          )}
          <div className="mt-4">
            <Slider label="Sound Drive" value={p.soundDrive} {...pinSlider('audioImpact', p.soundDrive)} step={0.01} onChange={p.onSoundDrive}
              touch testId="phone-sound-drive" />
          </div>
          <PhoneSoundEar autoCalibrate={p.mixer.settings.autoCalibrate !== false} />
          {/*
            Music Stir: the depth of the look's cord from the sound's mids
            onto Turbulence, which is how the music stirs the liquid since
            the solver stopped reading the analyser itself (PLAN 38u-4,
            38u-5). The desk has it in Patches, as the cord it is, where its
            depth is set and it is pulled like any other; the phone has no
            patch bay, so this slider is that cord's control here
            (lib/stir.ts `musicStirOf`, `withMusicStir`, on the settings and
            setter the sheets already share as `mixer`). At 0 the cord is
            pulled and the band stirs nothing; raised on a look saved
            before the cord existed, it puts one in.
          */}
          {p.mixer && (
            <div className="mt-3">
              <Slider label="Music Stir" value={musicStirOf(p.mixer.settings.sceneMappings)} min={0} max={1} step={0.01}
                onChange={(v) => p.mixer!.onSetting({ sceneMappings: withMusicStir(p.mixer!.settings.sceneMappings, v) })}
                display={`${Math.round(musicStirOf(p.mixer.settings.sceneMappings) * 100)}%`} touch testId="phone-music-stir" />
            </div>
          )}
          {/*
            Glass Slide: the depth of the look's cord from LFO 1 onto Glass
            Smear. The cover glass is still unless a hand or a cord moves it
            (PLAN 38u-11), and the looks that were built sliding carry their
            slide on that cord (lib/glassSlide.ts). The desk shows it in
            Patches; the phone has no patch bay, so this is the cord's
            control here, beside the music's. At 0 the cord is pulled and
            the glass rests; at 100% the glass's top speed is the dial's
            whole travel, three times the old default's.
          */}
          {p.mixer && (
            <div className="mt-3">
              <Slider label="Glass Slide" value={glassSlideOf(p.mixer.settings.sceneMappings)} min={0} max={1} step={0.01}
                onChange={(v) => p.mixer!.onSetting({ sceneMappings: withGlassSlide(p.mixer!.settings.sceneMappings, v) })}
                display={`${Math.round(glassSlideOf(p.mixer.settings.sceneMappings) * 100)}%`} touch testId="phone-glass-slide" />
            </div>
          )}
          {p.mixer && (glassSlideOf(p.mixer.settings.sceneMappings) > 0 || (p.mixer.settings.glassSmear ?? 0) > 0) && (
            <div className="mt-3">
              <Slider label="Glass Direction" value={p.mixer.settings.glassSmearAngle ?? 0}
                {...pinSlider('glassSmearAngle', p.mixer.settings.glassSmearAngle ?? 0)} step={5}
                onChange={(v) => p.mixer!.onSetting({ glassSmearAngle: v })} touch testId="phone-glass-direction" />
            </div>
          )}
          {/*
            Every patch cord on the look (PLAN 38x-6): Depth, plus Size and
            Volume for hands, replacing the three-role HAND_SLIDERS shortcut
            so the phone turns every cord the desk's patch bay shows.
          */}
          {p.mixer && <PhonePatches settings={p.mixer.settings} onSetting={p.mixer.onSetting} />}
          {p.mixer && <PhoneShaker settings={p.mixer.settings} onSetting={p.mixer.onSetting} />}
          {/* The Vortex Rings look's rings (PLAN 56-1b): Fire, Hold and their dials while the look's rings are on. */}
          {p.mixer && <PhoneVortex settings={p.mixer.settings} onSetting={p.mixer.onSetting} />}
          {/* How far the soap film stretches (PLAN 53-20e), while a film is up. */}
          {p.mixer && <PhoneSoapStretch settings={p.mixer.settings} onSetting={p.mixer.onSetting} />}
          {/*
            The water's glow (PLAN 48c): plankton that flash blue where the
            music's hands above shear the water, and tire. Glow, and while it
            is up the shear it fires at and its recharge, as the desk's Camera
            section has them, through the same mixer setting.
          */}
          {p.mixer && (
            <div className="mt-3">
              <Slider label="Glow" value={p.mixer.settings.glow ?? 0} {...pinSlider('glow', p.mixer.settings.glow ?? 0)} step={0.05}
                onChange={(v) => p.mixer!.onSetting({ glow: v })}
                touch testId="phone-glow" />
              {(p.mixer.settings.glow ?? 0) > 0.001 && (
                <>
                  <Slider label="Glow Shear" value={p.mixer.settings.glowShear ?? 30} {...pinSlider('glowShear', p.mixer.settings.glowShear ?? 30)} step={1}
                    onChange={(v) => p.mixer!.onSetting({ glowShear: v })}
                    touch testId="phone-glow-shear" />
                  <Slider label="Glow Recharge" value={p.mixer.settings.glowRecharge ?? 8} {...pinSlider('glowRecharge', p.mixer.settings.glowRecharge ?? 8)} step={0.5}
                    onChange={(v) => p.mixer!.onSetting({ glowRecharge: v })}
                    touch testId="phone-glow-recharge" />
                </>
              )}
            </div>
          )}
          </PanelGuard>
        </PhoneSheet>
      )}

      {sheet === 'play' && (
        <PhoneSheet title="Motion" onClose={close} testId="phone-sheet-play" initialStop="half">
          <PanelGuard name="The Motion sheet" inline onClose={close}>
          <div className={`grid gap-1.5 ${p.tilt.supported ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <Tile icon={Hourglass} label="Evolve" on={p.evolving} onPress={() => p.onEvolve(!p.evolving)} testId="phone-evolve" />
            {p.tilt.supported && (
              <button
                type="button"
                onClick={p.tilt.onToggle}
                aria-pressed={p.tilt.on}
                data-testid="phone-tilt"
                className={`flex min-h-[64px] flex-col items-center justify-center gap-1.5 rounded-lg border px-1.5 text-[13px] transition-colors active:scale-[0.97] ${
                  p.tilt.on ? LIT
                    : tiltNoSensor ? 'border-warn/60 bg-warn/15 text-warn active:bg-warn/25'
                    : 'border-border bg-elevated text-text-2 active:bg-active'
                }`}
              >
                <Smartphone size={20} />
                <span className="whitespace-nowrap tabular-nums leading-tight">
                  {p.tilt.on ? 'Tilting' : tiltNoSensor ? 'No sensor' : 'Tilt'}
                </span>
              </button>
            )}
          </div>
          {p.tilt.silent && !p.tilt.on && (
            <p className="mt-2 text-[13px] leading-snug text-warn" role="status">No motion sensor answered, so Tilt is off. It needs a phone or a tablet.</p>
          )}
          {p.tilt.refused && !p.tilt.on && (
            <p className="mt-2 text-[13px] leading-snug text-warn" role="status">The phone said no to its motion sensor. Settings → Safari → Motion &amp; Orientation Access turns it back on.</p>
          )}
          {/* The controller's grid on the glass (PLAN 30c): pads held as long as a finger is on them. */}
          <div className="mt-3">
            <p className="mb-1.5 text-[13px] font-medium text-text">Pads</p>
            <PhonePads testId="phone-pads" />
          </div>
          {/*
            The desk's Tip pad under a thumb (PLAN 18a-13j): for a phone on a stand,
            an iPad, or a hand that would rather not tip the phone itself. Hidden
            while Tilt is on, since the phone is then the dish and both would write
            the same two settings.
          */}
          <PhoneTipOrTiller settings={p.mixer.settings} onSetting={p.mixer.onSetting} tiltOn={p.tilt.on} />
          {p.tilt.on && <p className="mt-2 text-[13px] leading-snug text-muted">Tip the phone and the liquid runs downhill. The way you held it when you turned this on is level. Tip it one way and then the other, and with Slosh up it slops across.</p>}
          <div className="mt-3">
            <Slider label="Slosh" value={p.slosh} {...pinSlider('slosh', p.slosh)} step={0.05} onChange={p.onSlosh}
              touch testId="phone-slosh" />
          </div>
          <PhoneRockStyle settings={p.mixer.settings} onSetting={p.mixer.onSetting} />
          {/*
            The desk's two Tilt knobs (lib/handTilt.ts, PLAN 18a-13m): a hand's tip of
            the flat plate that stays where it is put, for a phone on a stand. Not the
            phone's own Tilt, which stands the plate up (Gravity), so both can be on.
          */}
          <div className="mt-3">
            <Slider label="Tilt left/right" value={p.mixer.settings.plateTiltX ?? 0} {...pinSlider('plateTiltX', p.mixer.settings.plateTiltX ?? 0)} step={0.01} onChange={(v) => p.mixer.onSetting({ plateTiltX: v })}
              touch testId="phone-tilt-x" />
            <Slider label="Tilt up/down" value={p.mixer.settings.plateTiltY ?? 0} {...pinSlider('plateTiltY', p.mixer.settings.plateTiltY ?? 0)} step={0.01} onChange={(v) => p.mixer.onSetting({ plateTiltY: v })}
              touch testId="phone-tilt-y" />
          </div>
          <div className="mt-4">
            <Slider label="Evolve Speed" value={p.evolveSpeed} {...pinSlider('automateRate', p.evolveSpeed)} step={0.01} onChange={p.onEvolveSpeed}
              disabled={!p.evolving} touch testId="phone-evolve-speed" />
            {!p.evolving && (
              <p className="-mt-3 text-[12px] leading-snug text-dim" data-testid="phone-evolve-speed-says">
                Turn Evolve on above to set how fast it drifts.
              </p>
            )}
          </div>
          {/*
            The plates, on every look. This section was here only on a look
            with two, as a picker, so the phone could neither give a look a
            back plate nor take one off (the owner reported the desk's half of
            the same gap). Now it is always here: the picker when there are
            two, with a button beside it that takes the back one off, and on a
            one-plate look a button that adds it.
          */}
          <SectionLabel>{p.layers > 1 ? 'The plate your fingers work' : 'Plates'}</SectionLabel>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: p.layers > 1 ? `repeat(${p.layers}, minmax(0, 1fr)) auto` : '1fr' }}>
            {p.layers > 1 && (
              <div className="contents" role="radiogroup" aria-label="The plate your fingers work">
                {Array.from({ length: p.layers }).map((_, i) => (
                  <button key={i} onClick={() => p.onLayer(i)} role="radio" aria-checked={p.activeLayer === i} data-testid={`phone-layer-${i}`}
                    className={`h-12 rounded-lg border text-[14px] ${p.activeLayer === i ? LIT : 'border-border bg-elevated text-text-2'}`}>
                    {i === 0 ? 'Front' : i === 1 ? 'Back' : `Layer ${i + 1}`}
                  </button>
                ))}
              </div>
            )}
            {p.layers > 1 ? (
              <button onClick={p.onRemoveLayer} disabled={!p.onRemoveLayer} data-testid="phone-remove-layer"
                className="h-12 rounded-lg border border-border bg-elevated px-4 text-[14px] text-text-2 disabled:opacity-60">
                {p.onRemoveLayer ? 'Take off back' : 'Back has a look'}
              </button>
            ) : (
              <button onClick={p.onAddLayer} data-testid="phone-add-layer"
                className="h-12 rounded-lg border border-border bg-elevated px-4 text-left text-[14px] text-text-2">
                + Add a back plate
              </button>
            )}
          </div>
          <SectionLabel>Turn the dish by itself</SectionLabel>
          <div className="mb-2 flex items-center gap-3" data-testid="phone-spin-strobe">
            <StrobeRing mode={p.spin.auto} rpm={p.spin.rpm} beats={p.spin.beats} bpm={p.spin.bpm} size={44} />
            <p className="text-[12px] leading-snug text-dim" data-testid="phone-spin-strobe-says">
              {Math.round(p.spin.auto) === 2 && p.spin.bpm > 0
                ? `Locked to ${p.spin.bpm} bpm: the dots stand still while the dish turns once in ${Math.round(p.spin.beats)} beats.`
                : Math.round(p.spin.auto) === 0 ? 'Auto Spin is off.'
                : `Turning at ${Math.abs(p.spin.rpm).toFixed(1)} rpm${Math.round(p.spin.auto) === 2 ? ' until a tempo is heard' : ''}.`}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Turn the dish by itself" data-testid="phone-spin-auto">
            {(['Off', 'Rate', 'Tempo'] as const).map((name, mode) => (
              <button key={name} onClick={() => p.spin.onChange({ spinAuto: mode })} role="radio" aria-checked={Math.round(p.spin.auto) === mode}
                data-testid={`phone-spin-auto-${name.toLowerCase()}`}
                className={`h-12 rounded-lg border text-[14px] ${Math.round(p.spin.auto) === mode ? LIT : 'border-border bg-elevated text-text-2'}`}>
                {name}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <Slider label="Spin rate" value={p.spin.rpm} {...pinSlider('spinRpm', p.spin.rpm)} step={0.5} onChange={(v) => p.spin.onChange({ spinRpm: v })}
              disabled={Math.round(p.spin.auto) === 0} touch testId="phone-spin-rate" />
            {Math.round(p.spin.auto) === 2 && (
              <Slider label="Beats a turn" value={p.spin.beats} {...pinSlider('spinBeats', p.spin.beats)} step={1}
                onChange={(v) => p.spin.onChange({ spinBeats: Math.round(v) })}
                disabled={Math.round(p.spin.auto) === 0} touch testId="phone-spin-beats" />
            )}
            <button onClick={() => p.spin.onChange({ spinRpm: -p.spin.rpm })} disabled={Math.round(p.spin.auto) === 0} data-testid="phone-spin-reverse"
              className="mt-1 h-12 w-full rounded-lg border border-border bg-elevated text-[14px] text-text-2 active:bg-active disabled:cursor-not-allowed disabled:opacity-65">
              Reverse
            </button>
          </div>
          <SectionLabel>Do something to it</SectionLabel>
          <div className="grid grid-cols-4 gap-1.5">
            <Tile icon={RotateCw} label="Flick" onPress={p.onSpin} testId="phone-spin" />
            <Tile icon={Shuffle} label="Randomise" onPress={() => { p.onLucky(); close(); }} testId="phone-lucky" />
            <Tile icon={Waves} label="Drain" onPress={() => { p.onDrain(); close(); }} testId="phone-drain" />
            <Tile icon={Trash2} label="Clear" onPress={() => { p.onClear(); close(); }} testId="phone-clear" />
          </div>
          <SectionLabel>Show &amp; Stage</SectionLabel>
          <div className={`grid gap-1.5 ${p.onAmbientMode ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <Tile icon={Lightbulb} label={p.show.running ? 'Stop the show' : p.show.paused ? 'Resume' : 'Auto show'} on={p.show.running} onPress={p.show.onToggle} testId="phone-show" />
            {p.onAmbientMode && (
              <Tile icon={Monitor} label={p.ambientMode ? 'Ambient on' : 'Ambient TV'} on={!!p.ambientMode} onPress={() => p.onAmbientMode?.(!p.ambientMode)} testId="phone-ambient" />
            )}
          </div>
          {(p.show.running || p.show.paused) && (
            <p className="mt-2 text-[13px] leading-snug text-muted" data-testid="phone-show-says">
              {p.show.paused ? `${p.show.name ?? 'The show'} is paused.` : `Playing ${p.show.name ?? 'a show'}${p.show.scenes ? ': a scene every twenty-odd seconds, the light going down between them.' : '.'}`}
            </p>
          )}
          </PanelGuard>
        </PhoneSheet>
      )}

      {sheet === 'mix' && (
        <PhoneSheet title="Mixer" onClose={close} testId="phone-sheet-mix" initialStop="half">
          <PanelGuard name="The Mixer sheet" inline onClose={close}>
          <MixerPanel
            settings={p.mixer.settings}
            onSetting={p.mixer.onSetting}
            hasFilm={p.mixer.hasFilm}
            hasMark={p.mixer.hasMark}
            onFade={p.mixer.takes?.onFade}
            fading={p.mixer.takes?.fading}
            backLook={p.mixer.backLook}
            touch
            testId="phone-mixer"
          />
          </PanelGuard>
        </PhoneSheet>
      )}

      {sheet === 'tabs' && p.deskTabs && (
        <PhoneSheet title="Tabs" onClose={close} onBack={() => open('more')} testId="phone-sheet-tabs" initialStop="half">
          <PanelGuard name="The Tabs sheet" inline onClose={close}>
            <PhoneTabsBody
              t={p.deskTabs}
              host={{
                liquids: p.liquids, selectedLiquidId: p.selectedLiquidId, dyeRoom: p.dyeRoom, onLiquid: p.onLiquid,
                dyeColors: p.dyeColors, onDyeColor: p.onDyeColor, palettes: p.palettes, paletteLock: p.paletteLock,
                onPalette: p.onPalette, onPicturePalette: p.onPicturePalette, onImageDye: p.onImageDye,
                onVideoDye: p.onVideoDye, video: p.video, tool: p.tool, onTool: (t) => p.onTool(t as PhoneTool),
                amount: p.amount, onAmount: p.onAmount, evolving: p.evolving, onEvolve: p.onEvolve,
                onDrain: p.onDrain, onLucky: p.onLucky, score: p.score, mixer: p.mixer,
              }}
            />
          </PanelGuard>
        </PhoneSheet>
      )}
      {/* Settings → Feedback, the same pane the sheet draws (PLAN 39a), a tap from More rather than at the far end of the Settings strip. */}
      {sheet === 'feedback' && (
        <PhoneSheet title="Feedback" onClose={close} onBack={() => open('more')} testId="phone-sheet-feedback">
          <PanelGuard name="The Feedback sheet" inline onClose={close}>
            <FeedbackPane card="" title="hidden" />
          </PanelGuard>
        </PhoneSheet>
      )}
      {sheet === 'record' && (
        <PhoneSheet title="Record" onClose={close} onBack={() => open('more')} testId="phone-sheet-record">
          <PanelGuard name="The Record sheet" inline onClose={close}>
            <div className="flex flex-col gap-3">
              <Tile
                icon={p.recording.on ? Square : Circle}
                label={p.recording.on ? `Stop · ${Math.floor(p.recording.seconds / 60)}:${String(p.recording.seconds % 60).padStart(2, '0')}` : 'Record'}
                on={p.recording.on}
                tone="live"
                onPress={p.recording.onToggle}
                testId="phone-record"
                glyph={<TapeReels seconds={p.recording.seconds} running={p.recording.on} height={20} />}
              />
              {/* What the Record tile makes, said in the same words as the desk's Record panel (lib/recordChoice.ts). */}
              <div className="flex flex-col gap-1.5" data-testid="phone-record-makes">
                <SectionLabel>Record makes</SectionLabel>
                <Segmented
                  value={p.recording.choice.video && p.recording.choice.take ? 'both' : p.recording.choice.take ? 'take' : 'video'}
                  options={[['video', 'Plate video'], ['take', 'Take'], ['both', 'Both']] as const}
                  onChange={(v) => p.recording.onChoice({ video: v !== 'take', take: v !== 'video' })}
                  height={48}
                  fill
                  testId="phone-record-makes-segmented"
                />
                <p className="text-[12px] text-dim">Plate video is a clip of the plate. A Take keeps your strokes to replay with the song.</p>
                {/* The clip's frame (lib/clipFrame.ts, PLAN 34f): 9:16 to post, or the screen as it is. */}
                <SectionLabel>Clip frame</SectionLabel>
                <Segmented
                  value={p.recording.shape}
                  options={[['portrait', 'Portrait 9:16'], ['plate', 'Screen as it is']] as const}
                  onChange={p.recording.onShape}
                  height={48}
                  fill
                  testId="phone-record-shape"
                />
                <p className="text-[12px] text-dim">
                  {p.recording.shape === 'portrait'
                    ? 'The middle 9:16 of the screen, with sound, as an MP4 where this phone can write one: ready for Reels and TikTok.'
                    : 'The whole screen, as it is.'}
                </p>
                <TurnPhoneNote shape={p.recording.shape} testId="phone-record-turn" />
                {p.recording.take && !p.recording.on && canShareClip(p.recording.take) && (
                  <button
                    type="button"
                    onClick={() => { void shareClip(p.recording.take!); }}
                    data-testid="phone-share-clip"
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-border-strong bg-elevated px-3.5 py-2 text-[14px] font-medium text-text active:bg-hover"
                  >
                    <Share2 size={16} />Share the last clip
                  </button>
                )}
              </div>
              <PhoneRecordExtras recordingOn={p.recording.on} />
            </div>
          </PanelGuard>
        </PhoneSheet>
      )}
      {sheet === 'wall' && p.deskTabs && (
        <PhoneSheet title="Wall & Mapping" onClose={close} onBack={() => open('more')} testId="phone-sheet-wall" initialStop="half">
          <PanelGuard name="The Wall & Mapping sheet" inline onClose={close}>
            {p.onAmbientMode && (
              <div className="mb-4">
                <Tile icon={Monitor} label={p.ambientMode ? 'Ambient on' : 'Ambient TV'} on={!!p.ambientMode} onPress={() => p.onAmbientMode?.(!p.ambientMode)} testId="phone-ambient" />
              </div>
            )}
            <SectionLabel>Wall</SectionLabel>
            {p.deskTabs.render('projectors')}
            <SectionLabel>Mapping</SectionLabel>
            {p.deskTabs.render('mapping')}
          </PanelGuard>
        </PhoneSheet>
      )}
      {sheet === 'sequencer' && p.deskTabs && (
        <PhoneSheet title="Sequencer" onClose={close} onBack={() => open('more')} testId="phone-sheet-sequencer">
          <PanelGuard name="The Sequencer sheet" inline onClose={close}>
            {p.deskTabs.render('sequences')}
          </PanelGuard>
        </PhoneSheet>
      )}
      {sheet === 'midi' && (
        <PhoneSheet title="MIDI & Learn" onClose={close} onBack={() => open('more')} testId="phone-sheet-midi">
          <PanelGuard name="The MIDI sheet" inline onClose={close}>
            {p.deskTabs?.render('midi')}
            {p.midiProps && (
              <>
                <SectionLabel>Learn &amp; Bindings</SectionLabel>
                <MidiPanel {...p.midiProps} onClose={() => {}} embed />
              </>
            )}
          </PanelGuard>
        </PhoneSheet>
      )}
      {sheet === 'patches' && p.deskTabs && (
        <PhoneSheet title="Patches" onClose={close} onBack={() => open('more')} testId="phone-sheet-patches" initialStop="half">
          <PanelGuard name="The Patches sheet" inline onClose={close}>
            {p.deskTabs.render('patches')}
          </PanelGuard>
        </PhoneSheet>
      )}
      {sheet === 'liquids' && p.deskTabs && (
        <PhoneSheet title="Liquid Designer" onClose={close} onBack={() => open('more')} testId="phone-sheet-liquids" initialStop="half">
          <PanelGuard name="The Liquid Designer sheet" inline onClose={close}>
            {p.deskTabs.render('liquids')}
          </PanelGuard>
        </PhoneSheet>
      )}
      {sheet === 'camera' && p.deskTabs && (
        <PhoneSheet title="Motion camera" onClose={close} onBack={() => open('more')} testId="phone-sheet-camera" initialStop="half">
          <PanelGuard name="The Motion camera sheet" inline onClose={close}>
            {p.deskTabs.render('room')}
          </PanelGuard>
        </PhoneSheet>
      )}
      {sheet === 'more' && (
        <PhoneSheet title="More" onClose={close} testId="phone-sheet-more">
          <PanelGuard name="The More sheet" inline onClose={close}>
          {/*
            Song titles as ink (PLAN 37x-10): the desk's Logo & Titles switch,
            on the phone. Kept in its own Titles & Logo group above the
            navigation tiles (H2-04): Songs, Settings, Guide and the rest close
            this sheet or open another, so anything below them is a sheet the
            hand (and `npm run switches`, which walks the sheet in order) would
            have to open again.
          */}
          {p.mixer && (
            <>
              <SectionLabel>Titles &amp; Logo</SectionLabel>
              <PhoneInkTitle settings={p.mixer.settings} onSetting={p.mixer.onSetting} hasMark={p.mixer.hasMark} />
            </>
          )}
          <SectionLabel>Ready for the show</SectionLabel>
          <PhoneReady />
          <PhoneGadgets />
          <PhoneCartridges />
          <PhoneAddons />
          <SectionLabel>Show &amp; Tools</SectionLabel>
          <div className="grid grid-cols-3 gap-1.5">
            <Tile
              icon={p.recording.on ? Square : Circle}
              label={p.recording.on ? `${makesText(p.recording.choice)} · ${Math.floor(p.recording.seconds / 60)}:${String(p.recording.seconds % 60).padStart(2, '0')}` : 'Record'}
              on={p.recording.on}
              tone="live"
              onPress={() => open('record')}
              testId="phone-open-record"
              glyph={<TapeReels seconds={p.recording.seconds} running={p.recording.on} height={20} />}
            />
            {p.deskTabs && <Tile icon={Monitor} label="Wall" onPress={() => open('wall')} testId="phone-wall" />}
            {p.deskTabs && <Tile icon={Clapperboard} label="Sequencer" onPress={() => open('sequencer')} testId="phone-sequencer" />}
            {(p.deskTabs || p.midiProps) && <Tile icon={Sliders} label="MIDI" onPress={() => open('midi')} testId="phone-midi" />}
            {p.deskTabs && <Tile icon={Cable} label="Patches" onPress={() => open('patches')} testId="phone-patches" />}
            {p.deskTabs && <Tile icon={FlaskConical} label="Liquids" onPress={() => open('liquids')} testId="phone-liquids" />}
            <Tile icon={Music} label="Songs" onPress={() => { close(); p.onSongs(); }} testId="phone-songs" />
            {p.deskTabs && <Tile icon={Camera} label="Motion cam" onPress={() => open('camera')} testId="phone-motion-cam" />}
            <Tile icon={Settings} label="Settings" onPress={() => { close(); p.onSettings(); }} testId="phone-settings" />
          </div>
          <SectionLabel>Screen &amp; Help</SectionLabel>
          <div className="grid grid-cols-3 gap-1.5">
            {p.onPlayScreen && <Tile icon={Waves} label="Play" onPress={() => { close(); p.onPlayScreen?.(); }} testId="phone-play-screen" />}
            {p.mixer && (
              <Tile
                icon={Moon}
                label={(p.mixer.settings.stageMode ?? 0) > 0.5 ? 'Stage on' : 'Stage mode'}
                on={(p.mixer.settings.stageMode ?? 0) > 0.5}
                onPress={() => p.mixer?.onSetting({ stageMode: (p.mixer.settings.stageMode ?? 0) > 0.5 ? 0 : 1 })}
                testId="phone-stage-mode"
              />
            )}
            <Tile icon={Monitor} label="Full layout" onPress={() => { close(); p.onFullLayout(); }} testId="phone-full-layout" />
            {p.deskTabs && <Tile icon={LayoutGrid} label="Tabs" onPress={() => open('tabs')} testId="phone-tabs" />}
            <Tile icon={BookOpen} label="Guide" onPress={() => { close(); p.onGuide(); }} testId="phone-guide" />
            <Tile icon={MessageSquare} label="Feedback" onPress={() => open('feedback')} testId="phone-feedback" />
            {p.onShortcuts && <Tile icon={Keyboard} label="Shortcuts" onPress={() => { close(); p.onShortcuts?.(); }} testId="phone-shortcuts" />}
            <PanelGuard name="The crash report">
              <CrashReportButton tile />
            </PanelGuard>
            {p.onOpenAccount && <Tile icon={signedOut ? LogIn : User} label={signedOut ? 'Sign in' : 'Account'} onPress={() => { close(); p.onOpenAccount?.(); }} testId="phone-account" />}
            {/* The iPhone app's other mode: the remote for a show on the
                laptop. Not on the website, whose https page cannot reach a
                laptop's plain ws:// relay (lib/appLink.ts). */}
            {isPhoneApp() && <Tile icon={Laptop} label="Laptop remote" onPress={() => { close(); goRemote(); }} testId="phone-laptop-remote" />}
            {canUseTvNear() && <Tile icon={Tv} label="Listen for a TV" onPress={() => { close(); goTvEar(); }} testId="tv-ear-open" />}
          </div>
          <PhoneDawBridge
            audioSource={p.audioSource}
            onAudioSource={p.onAudioSource}
            dawStatus={p.midiProps?.dawStatus}
            midi={p.midiProps?.midi}
            presets={p.midiProps?.presets ?? []}
          />
          <PhoneBackup />
          {/* The website's free visuals, in the apps only (SiteLink.tsx renders nothing on the site). */}
          <div className="mt-3"><SiteLink look="sheet" /></div>
          {accountShows.length > 0 && (
            <div className="mt-3 flex flex-col gap-1.5" data-testid="account-shows">
              <SectionLabel>Running shows on your account</SectionLabel>
              {accountShows.map((show) => (
                <button
                  key={show.id}
                  type="button"
                  onClick={() => { close(); joinAccountShow(show); }}
                  data-testid="account-show-join"
                  data-cg-account-show={show.id}
                  className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border border-border-strong bg-elevated px-3.5 py-2 text-left text-[14px] font-medium text-text active:bg-active"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                    <span className="truncate">{show.name}</span>
                  </span>
                  <span className="shrink-0 text-[13px] font-medium text-accent-text">Join show</span>
                </button>
              ))}
            </div>
          )}
          <p className="mt-3 text-[12px] leading-snug text-dim">
            Full layout is the laptop's, for the rest of this visit. The phone's comes back next time.
            {p.onPlayScreen && ' Play is the plain one: the plate, the dyes and three hands.'}
            {isPhoneApp() && ' Laptop remote makes this phone the remote for a show running on the laptop; Play here brings it back.'}
            {canUseTvNear() && ' Listen for a TV keeps the sound on this phone and sends eight numbers that describe it to ChromaGlass on your TV over Wi-Fi.'}
          </p>
          </PanelGuard>
        </PhoneSheet>
      )}
    </div>
  );
}, phoneStageEqual);

const PhoneHeader = memo(function PhoneHeader(p: {
  activeLookId: string | null;
  lookSwatch: string;
  lookName: string | null;
  lookSlot?: number | null;
  signedOut: boolean;
  audioOn: boolean;
  zoomOpen: boolean;
  zoomed: boolean;
  playing: boolean;
  onOpenLooks: () => void;
  onOpenSound: () => void;
  onOpenAccount?: () => void;
  onToggleZoom: () => void;
  onPlay: () => void;
  onHide: () => void;
}) {
  const { signedOut } = p;
  const inputLost = useInputLost();
  return (
    <div className="pointer-events-none flex shrink-0 flex-col gap-1.5 px-3 pt-[max(10px,env(safe-area-inset-top))] landscape:gap-1 landscape:pt-[max(4px,env(safe-area-inset-top))]">
      <div className="pointer-events-none flex items-start justify-between gap-2">
        <button
          onClick={p.onOpenLooks}
          className="pointer-events-auto flex h-12 min-w-0 max-w-[60%] items-center gap-2 rounded-full border border-border-strong bg-black/55 pl-1.5 pr-3 backdrop-blur-xl active:bg-black/70"
          data-testid="phone-look-button"
          aria-label="Choose a look"
        >
          <LookPicture lookId={p.activeLookId} swatch={p.lookSwatch} size={36} />
          <span className="truncate text-[14px] font-medium text-text">{p.lookName ?? 'Custom'}</span>
          <span className="shrink-0 text-muted"><SlideTray at={p.lookSlot ?? null} size={20} /></span>
          <ChevronDown size={16} className="shrink-0 text-muted" />
        </button>
        <div className="pointer-events-auto flex shrink-0 items-center gap-1 rounded-full border border-border-strong bg-black/55 p-0.5 backdrop-blur-xl">
          {p.onOpenAccount && (
            <button
              type="button"
              onClick={p.onOpenAccount}
              aria-label={signedOut ? 'Sign in' : 'Account'}
              data-cg-account-open=""
              data-cg-account-signin={signedOut ? '' : undefined}
              className={`flex h-12 items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-medium ${signedOut ? 'bg-primary text-on-primary' : 'text-text-2 active:bg-active'}`}
            >
              {signedOut ? <LogIn size={15} className="shrink-0" /> : <User size={15} className="shrink-0 text-muted" />}
              <span>{signedOut ? 'Sign in' : 'Account'}</span>
            </button>
          )}
          <button
            onClick={p.onToggleZoom}
            aria-expanded={p.zoomOpen}
            aria-label="Zoom"
            data-testid="phone-zoom"
            className={`flex h-12 w-12 items-center justify-center rounded-full ${p.zoomOpen || p.zoomed ? LIT : 'text-text-2 active:bg-active'}`}
          >
            <Microscope size={20} />
          </button>
          <button
            onClick={p.onPlay}
            aria-label={p.playing ? 'Pause the plate' : 'Paused. Play the plate'}
            aria-pressed={!p.playing}
            data-testid="phone-play"
            className={`flex h-12 w-12 items-center justify-center rounded-full ${p.playing ? 'text-text-2 active:bg-active' : LIT}`}
          >
            {p.playing ? <Pause size={20} /> : <Play size={20} fill="currentColor" />}
          </button>
          <button
            onClick={p.onHide}
            aria-label="Clean screen: hide everything. Two-finger tap to bring it back."
            data-testid="phone-hide"
            className="flex h-12 w-12 items-center justify-center rounded-full text-text-2 active:bg-active"
          >
            <EyeOff size={20} />
          </button>
        </div>
      </div>
      {/*
        While the source is Silent, the phone dock's Sound icon carries no dot
        and PhoneStatusStrip only reads "Ear off". This chip sits under the
        first header row so it never narrows the look button or enters the
        touch gap across the top, and opens the Sound sheet on tap (PLAN 55-4).
        The 48 px outer button matches PhonePlay's touch target around a 32 px
        visible pill matching the desk's "No sound · pick a source" chip.
      */}
      {!p.audioOn && (inputLost ? (
        <button
          type="button"
          onClick={p.onOpenSound}
          data-testid="phone-input-lost-chip"
          aria-label={inputLostWords(inputLost)}
          className="pointer-events-auto inline-flex h-12 self-start items-center"
        >
          <span className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-warn/60 bg-warn/15 px-2.5 text-[12px] font-semibold text-warn backdrop-blur-xl active:bg-warn/25">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warn" aria-hidden="true" />
            <span>Input lost</span>
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={p.onOpenSound}
          data-testid="phone-no-sound-chip"
          aria-label="No sound: pick a source"
          className="pointer-events-auto inline-flex h-12 self-start items-center"
        >
          <span className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-warn/60 bg-warn/15 px-2.5 text-[12px] font-medium text-warn backdrop-blur-xl active:bg-warn/25">
            <AttentionGlyph />
            <span>No sound · pick a source</span>
          </span>
        </button>
      ))}
      <GadgetsStopAll touch />
      <AddonsStopAll touch />
    </div>
  );
});

const DOCK_SHEETS = [
  ['looks', 'Looks', Palette],
  ['sound', 'Sound', Music],
  ['play', 'Motion', Waves],
  ['mix', 'Mix', SlidersVertical],
  ['more', 'More', MoreHorizontal],
] as const;

const PhoneDock = memo(function PhoneDock(p: {
  tool: PhoneTool;
  amount: number;
  liquidName: string | null;
  liquidColour: string;
  dyeRoom?: () => number;
  sheet: SheetName | null;
  evolving: boolean;
  tiltOn: boolean;
  audioOn: boolean;
  deaf: boolean;
  recordingOn: boolean;
  stageStatus: StageStatus;
  onToolTap: (id: PhoneTool, on: boolean) => void;
  onOpen: (s: SheetName) => void;
}) {
  const { sheet } = p;
  return (
    <div
      className="pointer-events-auto flex shrink-0 flex-col gap-1 border-t border-border bg-black/55 px-2 pt-1 landscape:gap-0.5 landscape:pt-0.5 backdrop-blur-xl"
      style={{ paddingBottom: 'max(4px, env(safe-area-inset-bottom))' }}
      data-testid="phone-dock"
    >
      <PhoneStatusStrip status={p.stageStatus} />
      <div className="flex flex-col gap-1.5 landscape:gap-1 wide-land:flex-row wide-land:items-center">
      <div className={`grid min-w-0 flex-1 grid-cols-6 gap-1 ${VORTEX_ON_HOLD ? 'landscape:grid-cols-12' : 'landscape:grid-cols-13'}`} data-testid="phone-tools">
        <div className="contents" role="radiogroup" aria-label="Tools">
        {TOOLS.map(({ id, label }) => {
          const on = p.tool === id;
          return (
            <button
              key={id}
              onClick={() => p.onToolTap(id, on)}
              role="radio"
              aria-checked={on}
              aria-label={on ? `${label}, in hand. Tap again for its amount` : label}
              data-testid={`phone-tool-${id}`}
              className={`relative flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border text-[12px] ${
                on ? `${LIT} translate-y-[2px]` : 'border-transparent text-text-2 active:bg-active'
              }`}
            >
              <ToolGlyph id={id} size={20} />
              <span>{label}</span>
              {on && Math.abs(p.amount - 1) > 0.01 && (
                <span className="absolute right-0.5 top-0.5 rounded-xs bg-black/60 px-1 font-mono text-[12px] text-text">{p.amount.toFixed(1)}</span>
              )}
            </button>
          );
        })}
        </div>
        <button
          onClick={() => p.onOpen('dye')}
          aria-pressed={sheet === 'dye'}
          aria-label={`Dye: ${p.liquidName ?? 'none'}. Choose a bottle and its colour`}
          data-testid="phone-open-dye"
          className={`flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border text-[12px] ${sheet === 'dye' ? LIT : 'border-transparent text-text-2 active:bg-active'}`}
        >
          {/* The bottle in hand, filled to what is left of the Dye Budget (PLAN 35e); it leans while its sheet is open. */}
          <LiveBottle colour={p.liquidColour} read={p.dyeRoom} height={20} tipped={sheet === 'dye'} testId="phone-dye-bottle" />
          <span className="max-w-full truncate px-0.5">{p.liquidName ?? 'Dye'}</span>
        </button>
      </div>
      <div className="grid shrink-0 grid-cols-5 gap-1 border-t border-border pt-1.5 landscape:pt-1 wide-land:w-[264px] wide-land:border-l wide-land:border-t-0 wide-land:pl-1.5 wide-land:pt-0">
        {DOCK_SHEETS.map(([name, label, Icon]) => (
          <button
            key={name}
            onClick={() => p.onOpen(name)}
            aria-pressed={sheet === name}
            data-testid={`phone-open-${name}`}
            className={`relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[12px] ${sheet === name ? `border ${LIT}` : 'border border-transparent text-text-2 active:bg-active'}`}
          >
            <Icon size={18} />
            <span>{label}</span>
            {name === 'play' && (p.evolving || p.tiltOn) && <span className={`absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full ${sheet === name ? 'bg-on-lit' : 'bg-accent'}`} />}
            {name === 'sound' && p.audioOn && <span className={`absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full ${p.deaf ? 'bg-warn' : 'bg-ok'}`} data-testid="phone-sound-dot" data-deaf={p.deaf ? 'true' : undefined} />}
            {name === 'more' && p.recordingOn && <span className="absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full bg-live" />}
          </button>
        ))}
      </div>
      </div>
    </div>
  );
});
