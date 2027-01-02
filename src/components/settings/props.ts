import React from 'react';
import type { MixTakes } from '../../lib/mixFade';
import { VisualizerSettings, BlendMode, PatchSource } from '../../types';
import type { AudioReading } from '../../lib/audioFeatures';
import { factoryFor } from '../../lib/midi';
import { plateAreas } from '../../lib/plateAreas';
import type { MidiController } from '../../hooks/useMidi';
import type { PinApi } from './controls';
import type { LiquidDesignerProps } from '../LiquidDesigner';
import type { OutputConfig, WallTest } from '../../lib/outputConfig';
import type { TempoLabel, TempoReading } from '../../lib/tempo';
import type { OscOutLabel } from '../../lib/oscOut';
import type { VideoShelfProps } from '../VideoShelf';
import type { EarView } from '../../hooks/useEarView';
import type { EngineStatus } from '../../lib/platform';
import type { DawBridgeStatus } from '../../lib/dawBridge';

/*
  The settings panel's props, and what it hands each section (PLAN 19ai-9).
  `SectionCtx` is the props a section reads (those with a default in the panel's
  signature arrive with it applied, so they are required here) and the panel's
  own locals: the shells' `keep` and `shown`, the card's classes, `goTo`, the
  engine's live reading. A name a section starts reading is added here and to
  the object the panel builds; the typecheck says when one is missing.
*/

export interface FilmPanelProps {
  /** The film projector: what's playing, and how to change it. */
  filmSource?: 'none' | 'file' | 'camera' | 'window';
  /** The file playing as the film (its name), while the source is a file. */
  filmName?: string | null;
  onFilmFile?: (file: File) => void;
  onFilmCamera?: () => void;
  /** The film's Webcam: which camera it shows, what opened, and whether it was unplugged. */
  filmCameraId?: string;
  onFilmCameraDevice?: (id: string) => void;
  filmCamera?: { label: string | null; fellBack: boolean } | null;
  filmCameraLost?: boolean;
  /** Another tab, window or screen, through the browser's own picker. */
  onFilmWindow?: () => void;
  onFilmClear?: () => void;
  /** The video loaded and its Play and Pour, for the Video section (VideoShelf, PLAN 14ag). */
  video?: VideoShelfProps;
}

export interface TempoPanelProps {
  /** Where the tempo is coming from, and the three ways to say it by hand. */
  tempo?: TempoLabel;
  onTap?: () => void;
  onTempoClear?: () => void;
  /** Ableton Link on or off at the show server (PLAN.md 13.5-link); offered only while one is there (`tempo.link.available`). */
  onLink?: (on: boolean) => void;
  /** Live's play and stop move the Sequence (PLAN.md 13.5-link-transport). */
  onLinkTransport?: (on: boolean) => void;
  onTempoBpm?: (bpm: number) => void;
}

export interface ScenePanelProps {
  /** The motion camera: whether it is watching, which one, and what it is seeing. */
  sceneOn?: boolean;
  onSceneToggle?: (on: boolean) => void;
  sceneState?: { active: boolean; error: string | null; device: string | null; fellBack?: boolean; lost?: boolean; ms?: number; energy?: number; raw?: number; people?: number } | null;
  /** External 120 ms telemetry store subscribed to only by the Room section's meter leaf (PLAN 46i). */
  sceneTelemetry?: { subscribe: (listener: () => void) => () => void; get: () => { ms: number; energy: number; raw: number; people: number } } | null;
  sceneDeviceId?: string;
  onSceneDevice?: (id: string) => void;
  /** Where the sensor draws what it sees, so the camera can be aimed. */
  scenePreviewRef?: React.RefObject<HTMLCanvasElement | null>;
}

export interface WallPanelProps {
  /** The projector's geometry and grade, and how to change it. */
  output?: OutputConfig;
  onOutput?: (next: OutputConfig) => void;
  onOutputReset?: () => void;
  /** The wall test (PLAN.md 8e): Load-in's test pattern and Identify, for the Wall section. */
  wallTest?: WallTest;
  onWallTest?: (t: WallTest) => void;
}

export interface SettingsPanelProps {
  settings: VisualizerSettings;
  /**
   * Song detection, the master switch: whether the app follows the song
   * playing at all, once it is named (by hand since automatic song
   * identification was retired, 2026-11-27). Off, nothing is followed, so no
   * set item, song show, sequence or saved look made for a song goes up on
   * its own.
   */
  songDetection?: boolean;
  onSongDetection?: (on: boolean) => void;
  onUpdate: (settings: Partial<VisualizerSettings>) => void;
  /** The ear's ten-a-second view, for the room calibration's readout, which subscribes to it itself (PLAN.md 46f). */
  earView?: EarView;
  onRecalibrate?: () => void;
  /** Flick a plate: spin it up and let the bed it rests on slow it down. */
  onFlickPlate?: (layer: number) => void;
  /**
   * Lay the plate again with the look that is on it (Build a Look's button, PLAN 59-54):
   * the opening picture and the areas' pools are only seen when a look is laid.
   */
  onLayLook?: () => void;
  /** Which solver is running and at what grid, e.g. "GPU · 512²". */
  engineStatus?: EngineStatus | null;
  /** The live reading (frame time), polled while the panel is open. */
  getLiveEngineStatus?: () => EngineStatus | null;
  /** The motion camera: whether it is watching, which one, what it is seeing, and its preview canvas (`useSceneSource().scenePanel`). */
  scene?: ScenePanelProps;
  /** The cameras plugged in (`useCameras`), for both cameras' pickers. */
  cameras?: readonly MediaDeviceInfo[];
  /** The film projector and the video loaded (`useFilm().filmPanel`). */
  film?: FilmPanelProps;
  /** The mark: a logo or title card over the finished frame, and whether one is loaded. */
  markLoaded?: boolean;
  /** The Mixer rows' take buttons (lib/mixFade.ts). */
  mixTakes?: MixTakes;
  /** The look the back plate is on, for the Mixer's Back Plate row (PLAN.md §16a). */
  backLook?: string | null;
  /** The look on the plate, by id, for its areas of the dish in the patch bay (PLAN 25h). */
  lookId?: string | null;
  onMarkFile?: (file: File) => void;
  onMarkClear?: () => void;
  /** The microphone inputs the browser can see, and the one the show listens to ('' = default). */
  /*
    What is listening, and on which device.

    The source buttons lived only in the old left-hand strip, so the section
    called Sound under a category called Inputs could change the microphone's
    *device* but not whether the microphone was the input at all. The Mic dot
    on the desk now opens this section, and a dot that reports the input has
    to land somewhere that can change it.
  */
  audioSource?: 'none' | 'microphone' | 'system' | 'file' | 'simulated' | 'drone' | 'daw';
  onAudioSource?: (s: 'none' | 'microphone' | 'system' | 'simulated' | 'drone' | 'daw') => void;
  /** The file picker, which cannot be opened from a value change. */
  onAudioFile?: () => void;
  audioInputs?: { id: string; label: string }[];
  audioInputId?: string;
  onAudioInput?: (id: string) => void;
  /** The house lights. */
  blackout?: boolean;
  onBlackout?: () => void;
  /** The projector's geometry, grade and wall test (`useOutput().wallPanel`). */
  wall?: WallPanelProps;
  /** Whether this machine is keeping its screen awake, and whether it can. */
  wakeLock?: { supported: boolean; held: boolean };
  /**
   * Open showing this section. This is what the command palette's per-section
   * rows use, so "the room" typed into ⌘K lands on the room rather than on the
   * top of a panel with seventeen of them.
   */
  focusSection?: string | null;
  /** The shelf, for the Liquids section: design, load and save liquids (LiquidDesigner). */
  liquids?: LiquidDesignerProps;
  /** What is already on each desk, and how to put something there. */
  pins?: PinApi;
  /** The controller, for the Controller section and its one-click setup. */
  midi?: MidiController;
  /** The full MIDI panel, for the things this panel's section does not hold. */
  onOpenMidi?: () => void;
  /**
   * Where the sound comes from, drawn at the top of Sound (PLAN 35c-7): the
   * sources, the shelf, the player and the drone, handed the section's input
   * picker to draw under the Mic. App() builds it, since the player's state is
   * its own.
   */
  soundSources?: (inputPicker: React.ReactNode) => React.ReactNode;
  /** Where the tempo is coming from, and the ways to set it (`useTempo().tempoPanel`). */
  tempo?: TempoPanelProps;
  /** The tempo source's reading, for the tap pad's beat light (it polls this itself). */
  readTempo?: () => TempoReading | null;
  /** The analyser's live reading, polled by the patch bay's spectrum strip (`BandStrip`, PLAN 30a). */
  readEar?: () => AudioReading | null;
  /** The tempo the dish's Tempo mode is lit by (tapped, clocked or heard), bpm, or 0. */
  spinBpm?: number;
  /** OSC out at the show server (PLAN.md 13.5-osc); null or absent until one is there to send it. */
  oscOut?: OscOutLabel | null;
  /** Switch it, or move it with a target ("address:port"); false if the target is refused. */
  onOscOut?: (on: boolean, target?: string) => boolean;
  /** Whether MIDI clock is arriving on the open port, for the note that says so. */
  midiClocked?: boolean;
  /** Where a desk says we are, formatted, or null when nothing is sending timecode. */
  timecode?: string | null;
  /** What to do when a second screen is connected. */
  projectorMode?: 'ask' | 'auto' | 'off';
  onProjectorMode?: (m: 'ask' | 'auto' | 'off') => void;
  projectorName?: string | null;
  onClose: () => void;
  /**
   * One section alone, as a desk panel draws it (Desk v2): no sheet, no rail,
   * no search, no title (the panel's header has it), and no other section
   * rendered at all.
   */
  embed?: string | null;
  /**
   * The Stage sheet (⌘,): the room and the machine only, the sections in the
   * `stage` category. Nothing in it saves into a look.
   */
  scope?: 'all' | 'stage';
  /** On a desk panel, where a link to another section goes: the sheet, at that section. */
  onGoTo?: (id: string) => void;
  /** Live DAW bridge status from `useRemote`, when active. */
  dawStatus?: DawBridgeStatus;
  /**
   * The phone layout is up (`usePhoneLayout` in `App()`, the one owner of that
   * answer): the Simulation section leaves out the 1024² grid, which a phone's
   * GPU cannot hold live (QA-33b-6).
   */
  phone?: boolean;
}

export type SectionCtx = Pick<SettingsPanelProps, 'lookId' | 'onLayLook' | 'settings' | 'onUpdate' | 'songDetection' | 'onSongDetection' | 'earView' | 'onRecalibrate' | 'engineStatus' | 'scene' | 'film' | 'mixTakes' | 'backLook' | 'onMarkFile' | 'onMarkClear' | 'onAudioSource' | 'onAudioInput' | 'onBlackout' | 'onProjectorMode' | 'wall' | 'wakeLock' | 'tempo' | 'readTempo' | 'readEar' | 'oscOut' | 'onOscOut' | 'liquids' | 'pins' | 'midi' | 'onOpenMidi' | 'soundSources' | 'onFlickPlate' | 'dawStatus'>
  & Required<Pick<SettingsPanelProps, 'cameras' | 'markLoaded' | 'audioSource' | 'audioInputs' | 'audioInputId' | 'blackout' | 'projectorMode' | 'projectorName' | 'spinBpm' | 'midiClocked' | 'timecode' | 'focusSection' | 'embed' | 'phone'>>
  & {
    filmInputRef: React.RefObject<HTMLInputElement | null>;
    markInputRef: React.RefObject<HTMLInputElement | null>;
    lookAreas: ReturnType<typeof plateAreas>;
    areaColours: string[][];
    canCaptureWindow: boolean;
    live: EngineStatus | null;
    showFrameSplit: boolean;
    blendModes: BlendMode[];
    keep: (id: string) => boolean;
    shown: (id: string) => boolean;
    detectedFactory: ReturnType<typeof factoryFor>;
    goTo: (id: string, from: string) => React.JSX.Element;
    listens: (source: PatchSource) => boolean;
    CARD: string;
    GRID: string;
    TITLE: string;
  };
