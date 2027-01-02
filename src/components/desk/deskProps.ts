import type { VideoShelfProps } from '../VideoShelf';
import type { ReactNode, Ref } from 'react';
import type { MixTakes } from '../../lib/mixFade';
import type { GoOn, LiquidType, VisualizerSettings } from '../../types';
import type { DeskLayout } from '../../lib/deskLayout';
import type { RollKind } from '../../lib/mashup';
import type { TabEdit } from '../../hooks/useDeskLayout';
import type { DeskDots } from './DeskHeader';
import type { SongScoreProps } from '../SongScore';
import type { EngineStatus } from '../../lib/platform';
import type { StageStatus } from './stageMode';
import type { ToolAmountMidi } from '../ToolAmount';

/**
 * A cue: one row of the set list.
 */
export interface Cue {
  id: string;
  name: string;
  /** Performer note ("What it is for" when saving a look). */
  note?: string;
  /** The look the item's chip pictures (a sequence's first stage's); absent when it is gone. */
  lookId?: string;
  /** Two of the look's own dyes, so a row is recognisable at a glance. */
  swatch: string;
  /** Seconds, or 0 for a cut. */
  fade: number;
  /** A set item's song, as a line: the item goes up on its own when that song plays. */
  song?: string;
  /** What a set item is: a look that ships, one saved, or a stage sequence. */
  kind?: 'look' | 'saved' | 'sequence';
  /** A set item whose look or sequence is not here any more. */
  missing?: boolean;
}

/** What a set item's menu can do. */
export type SetItemAction = 'link-song' | 'unlink-song' | 'capture' | 'keep-addons' | 'up' | 'down' | 'remove';
/** What the set's own menu can do. */
export type SetAction = 'import' | 'export' | 'import-show' | 'export-show' | 'clear' | 'song-shows' | 'save' | 'open' | 'delete' | 'rename' | 'new';

/**
 * Everything the one desk is given.
 *
 * It is the two old desks' props side by side, because it is the two old
 * desks' panels side by side: the cue list and the rides from Perform, the
 * bottles, dyes and recipe from Design. Grouped by the panel that reads them.
 */
export interface DeskProps {
  // ── Which tab, and its panels ──────────────────────────────────────
  /** The owner's tabs, in order (lib/deskTabs.ts). */
  tabs: { id: string; name: string }[];
  /** The one that is up. */
  tab: string;
  onTab: (id: string) => void;
  /** Rename, move, delete, add (empty or a copy of one), or put the three back. */
  onTabEdit: (e: TabEdit) => void;
  layout: DeskLayout;
  onLayout: (change: (l: DeskLayout) => DeskLayout) => void;
  onResetLayout: () => void;
  /**
   * The three that were screens of their own, as panels (`Sheet embed`):
   * the song shows, the sequences, and the music player with the drone.
   */
  screens: { songs: ReactNode; sequences: ReactNode };
  /**
   * A settings section drawn whole, for a panel (`SettingsPanel embed`).
   * Not drawn while `sheetOpen`: the sheet has every section in the page, and
   * two copies of a control under one test id is a control nobody can trust.
   */
  renderSection: (id: string) => ReactNode;
  sheetOpen: boolean;
  /** The Settings sheet at a section: a knob panel's way to the rest of it. */
  onOpenSection: (id: string) => void;
  /** The Stage sheet (⌘,). */
  onStage: () => void;
  /** Re-measure the plate's hole after the desk moves around it. */
  onRelayout?: () => void;

  // ── The header and the status line ─────────────────────────────────
  dots: DeskDots;
  midiName: string | null;
  onSound: () => void;
  onVideo: () => void;
  onMidi: () => void;
  onSearch: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts?: () => void;
  onOpenAccount?: () => void;
  /** `song`: following a known song's map by ear, and how sure (lib/followedPlace.ts `followLine`; PLAN.md 28g-2). */
  status: { audio: ReactNode; engine: EngineStatus | null; sequence: string | null; phone: number; rec: string | null; song?: string | null; flashRule?: 'flash' | 'red' | null; midiActivity?: boolean; stage?: StageStatus };
  onBlackout: () => void;
  blackout: boolean;

  // ── The plate bar ──────────────────────────────────────────────────
  plateRef: Ref<HTMLDivElement>;
  /** The look on the wall (Gig), and how long it has been up. */
  liveName: string | null;
  /** When that look went up, in `Date.now()`'s milliseconds; the bar's clock counts from it on its own tick (`LiveFor`). */
  liveSince: number;
  /** The look being built (Build), and whether it has changes. */
  lookName: string | null;
  edited: boolean;
  dirty: boolean;
  /**
   * Send to wall, for the header's Wall and ⌘⏎: in Preview with a wall up,
   * the copy's look goes to the wall (PLAN.md 8b); otherwise the projector
   * window opens, or comes forward. The plate bar had its own button for it
   * until the owner took it away (2026-10-29): two controls for one thing.
   */
  onSendToWall: () => void;
  onSave: () => void;
  onSaveOver?: () => void;
  onNew: () => void;
  savedLooks: { id: string; name: string; swatch: string; description?: string; made?: import('../../lib/strangerFile').Made }[];
  openLookId: string | null;
  onOpenSaved: (id: string) => void;
  onExportSaved?: (id: string) => void;
  onDeleteSaved: (id: string) => void;
  videoRecording?: boolean;
  videoSeconds?: number;
  /** The one Record button: starts what is chosen, or stops whatever is running. */
  onToggleRecord?: () => void;
  recordChoice?: { video: boolean; take: boolean };
  onRecordOptions?: () => void;
  performance: { clock: string; title?: string } | null;
  layer: number;
  layers: number;
  onLayer: (n: number) => void;
  onAddLayer: () => void;
  onRemoveLayer?: () => void;
  layerHeld?: string | null;
  layerReport?: { index: number; fill: number; colour: string }[];

  // ── Cues ───────────────────────────────────────────────────────────
  cues: Cue[];
  setName: string;
  savedSets: string[];
  onAddToSet: () => void;
  onSetAction: (a: SetAction, name?: string) => void;
  onItemAction: (id: string, a: SetItemAction) => void;
  songNow: string | null;
  /** The song as a score, its show's cues and the nudge (PLAN 28h); the Score panel, and the phone's Play sheet. */
  score?: SongScoreProps;
  liveId: string | null;
  nextId: string | null;
  onCue: (id: string) => void;
  onCueNow: (id: string) => void;
  onGo: () => void;
  /** When a Go lands (PLAN 10-go): the room's Go On setting, and its setter. */
  goOn: GoOn;
  onGoOn: (m: GoOn) => void;
  /** Go on the next bar whatever the setting says: the phone's long press on Go. */
  onGoBar: () => void;
  /** Undo the last look fade from the Cues panel (PLAN 49a / H3-07). */
  onBack?: () => void;
  canBack?: boolean;
  onGoBackPlate?: () => void;
  backLook?: string | null;
  onBackFollowsFront?: () => void;
  fade: number;
  onFade: (s: number) => void;
  cuedLook: { id: string; name: string } | null;
  liveLookId: string | null;
  onCueSaved: (id: string) => void;
  onSendSaved: (id: string) => void;
  onAddSavedToSet: (id: string) => void;
  onDrain: () => void;

  // ── Controls: rides, the recipe, the sections' knobs ───────────────
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  automated: boolean;
  onAutomate: (on: boolean) => void;
  ccFor: (key: keyof VisualizerSettings) => number | null;
  /** The look's own value of a setting, where a double-click on its knob or slider puts it back (8c). */
  lookValueOf?: (key: keyof VisualizerSettings) => number | undefined;
  /**
   * The desk is not drawn (the clean screen: the overlays hidden on the
   * laptop), but kept mounted so the panels in their own windows (PLAN.md 8g)
   * stay up on the other display. Unmounted, as it was, it closed them, at
   * the moment a mixer on the second screen matters most.
   */
  bare?: boolean;
  rideKeys: (keyof VisualizerSettings)[];
  onRideKeys: (keys: (keyof VisualizerSettings)[]) => void;
  recipeKeys: (keyof VisualizerSettings)[];
  onRecipeKeys: (keys: (keyof VisualizerSettings)[]) => void;
  /** Randomise; with a kind, a mash-up with another look or the colours alone (lib/mashup.ts). */
  onRandomise: (kind?: RollKind) => void;
  /** Show an Undo toast when a panel is closed with × (PLAN 49a / H5-04). */
  onPanelClosed?: (panelTitle: string, restore: () => void) => void;
  hasFilm: boolean;
  hasMark: boolean;
  takes?: MixTakes;

  // ── Materials ──────────────────────────────────────────────────────
  dyeBottles: LiquidType[];
  behaviourBottles: LiquidType[];
  bottleId: string;
  /** What is left of the Dye Budget, 0 to 1, read off the plate when asked (the picked bottle polls it). */
  dyeRoom?: () => number;
  onBottle: (id: string) => void;
  swatches: { hex: string; name: string }[];
  dye: string | null;
  onDye: (hex: string) => void;
  palettes: { name: string; colours: string[] }[];
  paletteLock: number | null;
  onPalette: (i: number | null) => void;
  /** A picture or video file's colours as the palette, "From picture" in the list (usePaletteLock, PLAN 43d). */
  onPicturePalette?: (file: File) => Promise<string | null>;
  onImageDye: () => void;
  onVideoDye: () => void;
  /** The video loaded, played or poured (VideoShelf, PLAN 14ag). */
  video?: VideoShelfProps;
  tool: string;
  onTool: (t: string) => void;
  amountOf?: (tool: string) => number;
  onAmountFor?: (tool: string, v: number) => void;
  toolAmount?: number;
  onToolAmount?: (v: number) => void;
  /** Optional MIDI learn handle for a tool's Amount (PLAN 47f-5). */
  toolMidi?: ToolAmountMidi;
  magnetSize?: number;
  onMagnetSize?: (v: number) => void;
}
