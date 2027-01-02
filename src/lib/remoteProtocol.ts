/**
 * Phone-remote protocol.
 *
 * The laptop runs the show — microphone, GPU, the whole visualizer — and the
 * phone is a control surface for it. They talk over a WebSocket relay on the
 * local network (see `server/remote-server.js`), which is chosen over a cloud
 * round-trip because dragging a slider should move the visuals now, not in
 * 200ms, and because a light show shouldn't stop working when the wifi does.
 *
 * Both ends speak the same small message set. The display is authoritative:
 * it owns the state and broadcasts a snapshot whenever anything changes, so a
 * phone that connects (or reconnects) mid-show immediately shows the truth
 * rather than whatever it last remembered.
 */

import type { VisualizerSettings } from '../types';
import type { PlateMotion } from './liquidMotion';
import type { PlateZones } from './plateZones';
import type { CastMessage } from './castProtocol';
import type { LiveSetup } from './liveShow';
import type { NdiNow } from './ndiOut';
import type { ReadyReport } from './show/showReady';
import type { SongSection } from './musicTypes';
import type { AutomationLane } from './automationLanes';
import type { NudgeKind } from './songScore';
import type { ActionWhat, ActionWhen, SongShow } from './songShows';
import type { VenueRig } from './lightsRig';
import { cleanPadTarget, type HandTarget, type PadTarget } from './padTarget';
import { isPhoneApp, relayFromUrl, relaySocketUrl } from './appLink';

/** WebSocket path the relay listens on. */
export const REMOTE_WS_PATH = '/remote-ws';
/** Served only by the show server; the display probes it before opening a socket. */
export const REMOTE_INFO_PATH = '/remote-info.json';

/** Query parameter that turns the app into the phone control surface. */
export const REMOTE_QUERY_PARAM = 'remote';

/** One-shot commands that aren't settings changes. */
export type RemoteAction =
  | 'play'
  | 'pause'
  | 'seed'
  | 'clear'
  | 'drain'
  | 'lucky'
  | 'undo-reset'
  | 'automate-on'
  | 'automate-off'
  /** Hide every overlay on the display (a clean projected frame) / bring them back. */
  | 'overlays-off'
  | 'overlays-on'
  /** The show sequencer's transport. */
  | 'seq-play'
  | 'seq-pause'
  | 'seq-next'
  | 'seq-prev'
  | 'seq-stop'
  /** The Vortex Rings look's Fire (PLAN 56-1b): two rings head on, now. */
  | 'rings-fire'
  /** The Logo Reveal (PLAN 37x-12): the loaded logo poured as ink, held, then let go on a kick. */
  | 'logo-reveal'
  /** Put the photosensitivity warning across the top now (PLAN 14r-8, lib/showWarning.ts). */
  | 'show-warning'
  /** Step through the display's preset list. */
  | 'preset-next'
  | 'preset-prev'
  /** The house lights: fade to black and back. */
  | 'blackout-toggle'
  /**
   * The desk's Go and Back, from a hand that is not at the desk.
   *
   * These are not `preset-next`: stepping the list applies a preset, which
   * clears the plate and reseeds. Go crossfades to whatever is armed, which
   * is the whole reason the cue list exists.
   */
  | 'go'
  | 'back'
  /** Record the show to a video file / stop. */
  | 'record-toggle'
  /** Start or stop recording a performance: what is painted, with the song playing. */
  | 'performance-toggle'
  /** A Mixer row's take button (lib/mixFade.ts): out over its fade time, or back in. */
  | 'mix-fade-led' | 'mix-fade-gel' | 'mix-fade-lumia' | 'mix-fade-front'
  | 'mix-fade-back' | 'mix-fade-film' | 'mix-fade-mark'
  /**
   * End the Mac app's live stream (PLAN 37x-4d). Stop only: going live is the
   * one press that cannot be taken back, so it is made at the desk, where the
   * panel names every destination before it goes; a phone in a pocket can
   * end a stream, never start one.
   */
  | 'live-stop'
  /**
   * The stand-by card in place of the show, or the show back: on the Mac
   * app's stream (PLAN 54r-0c, lib/liveStandby.ts) and on the wall
   * (54r-0c-2), whichever of them there is. Both ways from the phone, unlike
   * Go: the card says the show is coming, and the next press undoes it.
   */
  | 'standby-on' | 'standby-off'
  /**
   * NDI® Out on or off in the Mac app (PLAN 13.3). Both ways, unlike the live
   * stream: NDI goes to the venue's own network, not to the public, and a
   * VJ across the room asking for the feed is the usual reason to press it.
   * Pro only; the display refuses below Pro, as its Show menu does.
   */
  | 'ndi-on' | 'ndi-off'
  /**
   * Toggle the projector's alignment test pattern on the wall (PLAN 8e-1), so
   * someone standing at the wall can walk the corners with the grid up.
   */
  | 'wall-test';

/**
 * The slice of a `SongMap` the phone's Score draws (PLAN 28h-5): sections,
 * duration, and resampled energy, without the heavy `chroma` array so the
 * state sent over the show socket stays compact.
 */
export interface RemoteScoreMap {
  isrc: string;
  durationSec: number;
  sections: SongSection[];
  energyCurve: number[];
  /** Drawn automation lanes on the song map (PLAN 34e), omitted when empty. */
  automationLanes?: AutomationLane[];
}

/**
 * The song's score as the remote phone sees it (PLAN 28h-5): everything
 * `SongScore` needs except `scorePosition`, which rides as its own top-level
 * field so playhead ticks send a single number rather than re-sending the map.
 */
export interface RemoteScore {
  songName: string | null;
  phase: 'none' | 'unmapped' | 'hearing' | 'analyzing' | 'ready';
  nudgeSec: number;
  bpm: number;
  durationSec: number | null;
  map: RemoteScoreMap | null;
  show: SongShow | null;
}

/** The sequencer as the phone sees it. */
export interface RemoteSequencer {
  name: string | null;
  running: boolean;
  stageIndex: number;
  stageName: string | null;
  /** 0..1 through the current stage. */
  progress: number;
  stages: { name: string; seconds: number }[];
  /**
   * Every sequence there is to choose from, and the one chosen (PLAN 44k-8),
   * for the owner's assistant to pick one by name. Optional, since a display
   * one build older sends only the transport above.
   */
  /** Each sequence; `builtIn` ones stay as they shipped (edit a copy), `song` the one it was made for (PLAN 44k-16a). */
  sequences?: { id: string; name: string; stages: number; builtIn?: boolean; loop?: boolean; song?: string | null }[];
  selectedId?: string | null;
}

/** What the phone shows: mirrored from the display, never guessed. */
export interface RemoteState {
  settings: VisualizerSettings;
  activePresetId: string | null;
  /** The look on the plate: it stays that look when a dial is turned, where `activePresetId` goes null (Build a look's "its own", PLAN 59-54). */
  plateLookId?: string | null;
  isActive: boolean;
  isAutomated: boolean;
  /** False while the display is showing nothing but the liquid. */
  overlaysVisible: boolean;
  /** Now-playing title, when music intelligence has identified something. */
  trackName?: string | null;
  /** The show sequencer's transport state, when the display has one. */
  sequencer?: RemoteSequencer;
  /** Every preset the display can cue, the user's own included, so the tablet lists the same library as the laptop. */
  presets?: { id: string; name: string; macro: boolean; user: boolean }[];
  /** Whether the display has a MIDI controller live, for the tablet's status line. */
  midi?: string | null;
  /** The plate is faded to black. */
  blackout?: boolean;
  /** A recording is running, and for how many seconds. */
  recording?: number | null;
  /** What is armed but not yet sent, so the remote's Go can name it. */
  cuedPresetId?: string | null;
  cuedName?: string | null;
  /** Seconds the next Go will take, so the remote can print it on the button. */
  fadeSeconds?: number;
  /** Active 8 s plate Undo window after a destructive action (PLAN 49a). */
  undo?: { id: number; title: string } | null;
  /** Whether a film and a logo are loaded, so the remote's mixer can say when a row has nothing on the wall. */
  filmLoaded?: boolean;
  markLoaded?: boolean;
  /**
   * The Mixer rows fading now, and which way (lib/mixFade.ts), so the remote's
   * take buttons light and say what a press will do as the desk's do: from the
   * level alone, a fade half-way out read "Fade out", and a press turned it back in.
   */
  rowFading?: Partial<Record<'led' | 'gel' | 'lumia' | 'front' | 'back' | 'film' | 'mark', 'in' | 'out'>>;
  /**
   * The Mac app's live stream while it is on air (PLAN 37x-4d), so the phone
   * can say so and stop it: a test or the real thing, for how long, to
   * where, and whether a destination is dropping frames or retrying.
   */
  live?: {
    test: boolean; seconds: number; names: string[]; trouble: boolean;
    /**
     * Each destination's health and the frames the encoder could not take
     * (PLAN 44j), for the owner's assistant to read a stream by: what the
     * Live Show panel shows, without an address or a key. Optional, since a
     * display one build older sends only the four above.
     */
    destinations?: { name: string; phase: string; kbps: number; secondsBehind: number; dropping: boolean; reconnects: number; error: string | null }[];
    skipped?: number;
    /** The stand-by card is on the stream (PLAN 54r-0c). Optional: a display one build older has none. `standby` below is the newer word; this one stays for a phone page a build older than its display. */
    standby?: boolean;
    /** Why the stream's sound is silent, or null when it is heard (PLAN 13-native-9c-sound). Optional: an older display sends none. */
    silent?: string | null;
  } | null;
  /**
   * The stand-by card is up in place of the show, on the stream, the wall or
   * both (PLAN 54r-0c-2). Sent whether or not anything is streaming: a show
   * in a room has only the wall. Optional: an older display sends none, and
   * puts the card on its stream alone.
   */
  standby?: boolean;
  /**
   * What can be streamed to before going live (PLAN 44j): the Live Show
   * panel's saved destinations by name, service and whether a key is kept,
   * never the address or the key, and how the last stream ended. Null
   * outside the Mac app.
   */
  liveSetup?: LiveSetup | null;
  /** What the show hears (PLAN 44j): the sound source, and the file's name when it is one; the microphone's inputs by the picker's names, and the one chosen, null for the default (44k-12). */
  sound?: { source: 'none' | 'microphone' | 'system' | 'file' | 'simulated' | 'drone' | 'daw'; file: string | null; input?: string | null; inputs?: string[] };
  /**
   * The bottles on the bench, by id, name and the colour each pours, and the
   * one in hand (PLAN 44k-6), so the owner's assistant picks a bottle that is
   * there rather than guessing one this bench never had.
   */
  bench?: { bottles: { id: string; name: string; color: string }[]; inHand: string };
  /** The beat clock's tempo, where it comes from, and Ableton Link (PLAN 44k-7, app/tempoNow.ts). */
  tempo?: { bpm: number; source: string | null; link: { available: boolean; on: boolean; peers: number; follows: boolean } };
  /**
   * The set list (PLAN 44k-3): its items by number from 1, as the desk lists
   * them, which one is armed and the Go's fade, so the owner's assistant arms
   * item 3 rather than guessing what "the third" is. `look` is the look an
   * item sends (null for a sequence), for the guard's Undo.
   */
  set?: { name: string; items: { n: number; name: string; kind: string; look: string | null; fade: number | null; missing: boolean; song?: string | null }[]; armed: number | null; fadeSeconds: number; saved?: { name: string; items: number }[] };
  /**
   * The song shows (PLAN 44k-5): Follow songs, the show running and the show
   * of the song playing, and every show by id and song, without their actions
   * (the assistant reads one show whole with its own question, so the state a
   * phone is sent stays small). Not `songs`: that name is the phone
   * controller's own, already fixed by its check (`scripts/controller.mjs`,
   * PLAN 12-ctl), with another shape (PLAN 44k-5a folds the two together).
   */
  songShows?: { follow: boolean; running: { showId: string; song: string | null; manual: boolean } | null; current: string | null; shows: { id: string; song: string; actions: number }[] };
  /**
   * The music player (PLAN 44k-2, app/musicNow.ts): what is loaded (a shelf
   * track's title or a file's name), its length, playing or not, the loop,
   * and the shelf. `at` is where it was at `atTime` (epoch ms), taken on a
   * play, pause, seek or new file and not on the clock's every tick, so the
   * state is not re-sent to every phone four times a second; the reader
   * carries it forward while it plays.
   */
  player?: { name: string | null; kind: 'track' | 'file' | null; artist: string | null; length: number; at: number; atTime: number; playing: boolean; loop: boolean; library: { title: string; artist: string; seconds: number }[] };
  /**
   * The ear's presses (PLAN 44k-10, app/earNow.ts): the song detector on or
   * off, the room's calibration as it was when it last started or ended
   * (null with Auto Calibrate off or nothing heard; dBFS, rounded), and
   * Listen's phase, the song it named and the Songs panel's line for it.
   */
  ear?: { detector: boolean; room: { calibrating: boolean; floorDb: number; peakDb: number } | null; listen: { phase: string; song: { title: string; artist: string } | null; line: string } };
  /**
   * The set list as the phone controller shows it (PLAN 12-ctl-1): the desk's
   * cue list in its order, each item by its id and the name the desk shows,
   * the item on stage and the item armed, both from the desk, never from the
   * phone's own tap. Beside `set`, which is the assistant's numbered reading
   * of the same list (PLAN 44k-5a folds the two together).
   */
  setList?: { name: string; items: { id: string; name: string }[]; liveId: string | null; cuedId: string | null };
  /**
   * The song shows as the phone controller shows them (PLAN 12-ctl-1): each by
   * id and its song's title, the one running, and the Songs panel's Follow
   * songs switch (not the `songFollow` dial). Beside `songShows`, the
   * assistant's reading.
   */
  songs?: { shows: { id: string; title: string }[]; runningId: string | null; follow: boolean };
  /**
   * Recording's options and the kept Takes (PLAN 44k-11, app/recordNow.ts):
   * what Record makes, the Plate video's quality, fps, container and sound,
   * the containers this browser's encoder writes, the last video, and the
   * newest Takes (numbered from 1, the newest) with the one replaying.
   */
  record?: {
    makes: 'video' | 'take' | 'both'; quality: string; fps: number; format: string; sound: boolean; formats: string[]; videoSupported: boolean;
    lastVideo: { filename: string; seconds: number; sizeBytes: number } | null;
    takes: { n: number; id: string; title: string | null; artist: string | null; seconds: number; gestures: number; clock: 'song' | 'wall'; date: string }[];
    takeCount: number; replaying: number | null;
  };
  /**
   * Film, pours, the room camera and the mark (PLAN 44k-13, app/mediaNow.ts):
   * what drives the plate as the film, what pours into the dish, the room
   * camera on or off and which camera, the mark up or not, the cameras by the
   * pickers' names, and the video loaded (PLAN 14ag).
   */
  media?: MediaNow;
  /** OSC out and MIDI (PLAN 44k-14, app/outputsNow.ts): OSC out's switch and target, MIDI on or off, its ports by name, clock and the map. */
  outputs?: OutputsNow;
  /** The projector (PLAN 44k-15, app/projectorNow.ts): the cast window and the projector mode, and the wall's geometry, grade and test card. */
  projector?: ProjectorNow;
  /** The desk (PLAN 44k-16, 44k-17, app/deskNow.ts): its tabs and their panels, the pins, the palette lock, the tool and plate in hand, Ambient TV and the MIDI activity overlay. */
  desk?: DeskNow;
  /** The song's score for the phone's Songs screen (PLAN 28h-5). */
  score?: RemoteScore;
  /** Where the song's playhead sits, seconds; kept beside `score` so 2 Hz ticks delta as one number. */
  scorePosition?: number;
  /**
   * The Mac app lost its Metal helper this launch, and the page drew its own
   * plate from then on (PLAN 13-native-6b-14j, `HelperLost` in
   * components/plateMac.ts): which plate went, the strip's few words and the
   * sentence to show. Null on the web and while the helper is up; always
   * present, so its arrival is a change of one key and never a full state.
   */
  plateLost?: { plate: 'wall' | 'draft'; item: string; words: string; at: number } | null;
  /**
   * The Ready list (PLAN 54r-6a): the display's finished report, sentences and
   * all, because every reading behind it is the display's and this page could
   * work out none of them. Null until the list is first worked out for a
   * listening remote (`app/readyReport.ts`), and always present, so its arrival
   * is a change of one key and never a full state. It has a key of its own so a
   * line that moves sends the seven lines and nothing else.
   */
  ready?: ReadyReport | null;
}

/**
 * Incremental snapshot update: only the top-level fields of `RemoteState`
 * that changed since the previous version, with `settings` holding only the
 * changed keys. A delta never removes a key (see `diffRemoteState`).
 */
export type RemoteStateDelta = Omit<Partial<RemoteState>, 'settings'> & {
  settings?: Partial<VisualizerSettings>;
};

/**
 * Apply a `state` message (full snapshot or versioned delta) onto the
 * receiver's held `RemoteState`. Ignores a delta whose `base` does not match
 * `prevV` so a phone that connects late waits safely for its full snapshot.
 */
export function applyRemoteState(
  prev: RemoteState | null,
  prevV: number | null,
  message: Extract<RemoteMessage, { type: 'state' }>,
): { state: RemoteState | null; v: number | null } {
  if (message.base === undefined) {
    return { state: message.state, v: message.v ?? null };
  }
  if (!prev || prevV !== message.base) {
    return { state: prev, v: prevV };
  }
  const nextSettings = message.state.settings && prev.settings
    ? ({ ...prev.settings, ...message.state.settings } as VisualizerSettings)
    : ((message.state.settings as VisualizerSettings | undefined) ?? prev.settings);
  return {
    state: { ...prev, ...message.state, settings: nextSettings },
    v: message.v,
  };
}

/** What a phone holds of the laptop's state: the state, its version, and whether it is waiting for a whole one. */
export interface HeldRemoteState { state: RemoteState | null; v: number | null; awaitingFull: boolean }

/**
 * Fold one `state` message into what a phone holds. Pure, so the phone calls
 * it once per message outside React and hands `setState` the result: the
 * first version of 46p folded inside a `setState` updater that also wrote the
 * version, and StrictMode's second run of that updater saw a base mismatch
 * and kept the old state, so the delta was dropped and recorded as applied
 * (the 12-06 review of #1205). `applied` says whether the state moved on;
 * `resync` is true once, on the first delta that does not fit, and the phone
 * then lays no deltas until a whole snapshot comes.
 */
export function foldRemoteState(
  held: HeldRemoteState,
  message: Extract<RemoteMessage, { type: 'state' }>,
): { held: HeldRemoteState; applied: boolean; resync: boolean } {
  const isFull = message.base === undefined;
  if (!isFull && (held.awaitingFull || !held.state || held.v !== message.base)) {
    // Before any whole snapshot there is nothing to ask for: the one the
    // join brings is on its way.
    const resync = !held.awaitingFull && held.state !== null;
    return { held: { ...held, awaitingFull: held.awaitingFull || held.state !== null }, applied: false, resync };
  }
  const next = applyRemoteState(held.state, held.v, message);
  return { held: { state: next.state, v: next.v, awaitingFull: false }, applied: true, resync: false };
}

/**
 * Compute the minimal delta between two `RemoteState` snapshots where
 * unchanged sections keep their previous object references. Returns null
 * when nothing changed, and `'full'` when the change is one a delta cannot
 * carry, so the sender sends a whole snapshot instead.
 *
 * A delta only ever adds or replaces: the receiver and the relay both lay it
 * over what they hold (`{ ...prev, ...delta }`, and the same for settings).
 * So a key that was there and is now gone, a setting the laptop dropped or a
 * part of the state that went back to undefined (`desk` before its hook has
 * run, say), cannot be said as a delta at all. JSON drops an undefined value,
 * and sending the whole settings object in its place still left the old key
 * on the phone and in the relay's cache that a late joiner is served from (the
 * 12-06 review of #1205). Removals are rare (a look retired, a hook not yet
 * mounted), so a whole snapshot for them costs nothing that matters, and it
 * keeps one meaning for a delta rather than a flag every reader must honour.
 */
export function diffRemoteState(prev: RemoteState, next: RemoteState): RemoteStateDelta | 'full' | null {
  const delta: RemoteStateDelta = {};
  let changed = false;

  if (next.settings !== prev.settings) {
    const prevS = prev.settings as unknown as Record<string, unknown>;
    const nextS = next.settings as unknown as Record<string, unknown>;
    for (const k in prevS) {
      if (prevS[k] !== undefined && nextS[k] === undefined) return 'full';
    }
    const patch: Record<string, unknown> = {};
    let anySetting = false;
    for (const k in nextS) {
      const v = nextS[k];
      if (v !== undefined && !Object.is(v, prevS[k])) {
        patch[k] = v;
        anySetting = true;
      }
    }
    if (anySetting) {
      delta.settings = patch as Partial<VisualizerSettings>;
      changed = true;
    }
  }

  for (const k of Object.keys(prev) as (keyof RemoteState)[]) {
    if (prev[k] !== undefined && next[k] === undefined) return 'full';
  }
  for (const k of Object.keys(next) as (keyof RemoteState)[]) {
    if (k === 'settings') continue;
    if (!Object.is(next[k], prev[k])) {
      (delta as Record<string, unknown>)[k] = next[k];
      changed = true;
    }
  }

  return changed ? delta : null;
}

/** One panel on a tab: where it is (a column, the deck, floating) and whether it is folded to its header. */
export interface DeskPanelNow { id: string; name: string; where: 'left' | 'right' | 'deck' | 'float'; folded: boolean }
/** The desk as the page holds it (PLAN 44k-16, 44k-17, app/deskNow.ts); each part null until its hook has run. */
export interface DeskNow {
  /** The tabs in the strip's order, the one up, and each one's panels, plate mode and deck. */
  tabs: { id: string; name: string; plate: 'live' | 'preview'; deckFolded: boolean; panels: DeskPanelNow[] }[] | null;
  up: string | null;
  /** The settings pinned to the rides (Perform) and to the recipe (Design), by key, in their order. */
  pins: { rides: string[]; recipe: string[] } | null;
  /** The MIDI activity overlay, and Ambient TV mode (the governor's quiet rungs). */
  activity: boolean | null;
  ambient: boolean | null;
  /** The palette lock, by its harmony's name, or null when the colours roam. */
  palette: { lock: string | null } | null;
  /** The tool in hand and its amount, and the plate in hand (from 0) of the plates on the stage. */
  hand: { tool: string; amount: number; layer: number; layers: number } | null;
}

/** The projector as the page holds it (PLAN 44k-15, app/projectorNow.ts); null until its hook has run. */
export interface ProjectorNow {
  /** The second screen found (its label, or null), the screens permission, the projector mode, and whether the show's window is open. */
  cast: { screen: string | null; permission: string; mode: 'ask' | 'auto' | 'off'; casting: boolean } | null;
  /** The wall (lib/outputConfig.ts): its geometry and grade, the mapped shapes counted, and the test card and Identify. */
  wall: {
    flipX: boolean; flipY: boolean; corners: number[];
    maskTop: number; maskRight: number; maskBottom: number; maskLeft: number; maskFeather: number;
    gain: number; gamma: number; flashGuard: boolean; surfaces: number; test: boolean; identifying: boolean;
  } | null;
}

/** What the plate is filmed, poured and marked with, as the display reports it (RemoteState `media`). */
/** OSC out and MIDI as the page holds them (PLAN 44k-14, app/outputsNow.ts). */
export interface OscOutNow { on: boolean; target: string; pro: boolean; says: string }
export interface MidiNow {
  /** Web MIDI exists in this browser (Safari has none). */
  supported: boolean;
  /** Switched on, and Web MIDI answered (`open`), or why not (`error`). */
  on: boolean; open: boolean; error: string | null;
  inputs: string[]; outputs: string[];
  /** `all`, or an input's name; `auto`, `off`, or an output's name. A port chosen and since unplugged reads as its word. */
  input: string; output: string;
  /**
   * The controller chosen in Settings is not one of those plugged in (PLAN 54r-6d).
   * `input` cannot say it: a choice that is not in the list is published as `all`,
   * so the remote's menu never shows an id. But the hook wires only the chosen port
   * (hooks/useMidi.ts `wireInputs`), so with the chosen one unplugged and another
   * plugged in the app hears no controller at all while the rest of this reads "all,
   * one input". Absent from a display built before it was sent, which is not the
   * same as "still plugged in": such a display does not know.
   */
  inputGone?: boolean;
  /** MIDI clock arriving, and the map in use, by its name and its bindings' count. */
  clocked: boolean; map: { name: string; bindings: number };
}
export interface OutputsNow {
  oscOut: OscOutNow | null;
  midi: MidiNow | null;
  /** NDI® Out in the Mac app (PLAN 13.3, lib/ndiOut.ts); null or absent where there is none (the website, an older display). */
  ndi?: NdiNow | null;
}

export interface MediaNow {
  /** The film: its source, the file's name, the camera's name, and whether that camera was unplugged mid-show. */
  film: { source: 'none' | 'file' | 'camera' | 'window'; name: string | null; camera: string | null; cameraLost: boolean };
  /** The film pouring into the dish (a picture, once laid, is dye and not a pour). */
  pour: { playing: boolean; name: string | null };
  /** The video loaded, by its name: the one the Video panel's row plays and pours, and film/pour_file's `loaded` take (PLAN 14ag). */
  video: string | null;
  /** The room camera (the motion camera): on, the camera's name (null: the browser's own pick), and whether last session left it on. */
  room: { on: boolean; camera: string | null; resume: boolean };
  /** The mark (the logo card) is up. */
  mark: boolean;
  /** The cameras by the pickers' names. */
  cameras: string[];
}

/** One step of a TV's WebRTC handshake (lib/tvFeed.ts), or the display turning it away (no Home or Pro here; three TVs already). */
export type TvSignal =
  | { kind: 'offer' | 'answer'; sdp: string }
  | { kind: 'ice'; candidate: RTCIceCandidateInit | null }
  | { kind: 'refused'; reason: 'tier' | 'full' };

/** Who plays as a guest, and what they may do (PLAN 14m-guest). The relay's own copy; nothing here is a setting of the look. */
export interface GuestsStatus {
  open: boolean;
  key: string | null;
  /** How hard a guest's hand lands, 0..1. */
  level: number;
  /** The plate a guest who joins next is given. */
  plate: number;
  list: { id: number; plate: number }[];
}

/** What an outside gadget may do (docs/link.md): hear the show, or play it too. The performer chooses, never the gadget. */
export type GadgetMode = 'listen' | 'play';
/** Who made it, in the gadget's own words: shown, never trusted. */
export type GadgetMade = { id?: string; version?: string; by?: string; about?: string; maker?: string; terms?: string };
/** A gadget waiting for the performer's Allow, with the four digits it is showing. */
export type GadgetAsk = { id: string; code: string; name: string; wants: GadgetMode; made?: GadgetMade };
/** A gadget that was allowed. Its key stays on the server. */
export type Gadget = { id: string; name: string; mode: GadgetMode; wants: GadgetMode; made?: GadgetMade; connected: boolean };

export type RemoteMessage =
  /** Sent on connect so the relay knows which way to route. A mirror is a network display: any browser on the LAN showing the show. */
  | {
      type: 'hello'; role: 'display' | 'controller' | 'mirror' | 'assistant' | 'tv' | 'guest'; key?: string;
      /** A TV with no key asking to pair by four digits (PLAN 12-tv-2, server/tv-pairing.js). */
      pair?: boolean;
      /** Controller (RemoteControl) supports versioned incremental `state` deltas. */
      deltas?: boolean;
      /** Controller: a random word for this page load, so the relay puts out the page's own dead socket when it comes back (PLAN 54n-4b). */
      page?: string;
    }
  /**
   * Relay → a client it is turning away, before it closes it: the wrong key, or
   * (PLAN 14m) an address that gave three wrong keys and is locked out for a few
   * minutes, `retryMs` from now. A locked phone waits that long rather than
   * knocking again, since every knock while locked is refused unread.
   */
  | {
      type: 'denied'; retryMs?: number;
      /**
       * A TV pairing (PLAN 12-tv-2) hears four more: the laptop said No
       * (`refused`), nobody answered in two minutes or it asked again
       * (`expired`), four TVs already ask (`busy`), or its own key is one this
       * show does not hold, forgotten or another Mac's (`unpaired`).
       *
       * A guest (PLAN 14m-guest) hears two of its own: the show has put its
       * guests out (`guests-closed`, which also ends a socket already
       * playing), or as many are playing as it takes (`guests-full`).
       */
      reason: 'key' | 'locked' | 'assistant-off' | 'not-laptop' | 'refused' | 'expired' | 'busy' | 'unpaired'
        | 'guests-closed' | 'guests-full';
    }
  /** Relay → display, when a network display joins and needs the whole show. */
  | { type: 'request-cast' }
  /** Relay → display: how many network displays are connected. */
  | { type: 'mirrors'; count: number }
  /** Relay → display: how many phones (controllers) are connected. */
  | { type: 'controllers'; count: number }
  /** Relay → controllers, when a show page goes: how many are left. None left, and what a phone holds is the past. */
  | { type: 'displays'; count: number }
  /** Relay → display: how many assistants are connected. */
  | { type: 'assistants'; count: number }
  /**
   * Relay → display: Ableton Link (PLAN.md 13.5-link), sent on connect and,
   * while it is on, twenty times a second. `beat` is the session's beat at the
   * moment of sending, so its fraction is the beat's phase and its value modulo
   * four is the bar's (beat zero is every peer's bar line); null while no session is joined.
   */
  | { type: 'link'; on: boolean; peers: number; bpm: number; beat: number | null; playing: boolean; locked?: boolean }
  /** Display → relay: switch Link on or off. The relay takes it from the laptop's own page only. */
  | { type: 'link-enable'; on: boolean }
  /** Relay → display: the DAW bridge plugin's status (`server/dawBridge.js`, `docs/dawbridge.md`). */
  | { type: 'daw'; on: boolean; instance?: string; host?: string; sampleRate?: number; latency?: number; locked?: boolean; error?: string; instances?: { instance: string; host: string; sampleRate: number; latency: number }[] }
  /** Relay → display: a DAW bridge automation slot (0..31) at full float32 resolution (0..1). */
  | { type: 'daw-slot'; slot: number; value: number }
  /** Relay → display: the DAW's transport, with beat position rebuilt in double precision. */
  | { type: 'daw-transport'; playing: boolean; bpm: number; beat: number; barBeat: number; num: number; den: number; ahead: number }
  /** Display → relay: what each of the 32 DAW bridge slots is bound to (`""` when unbound). */
  | { type: 'daw-names'; names: string[] }
  /** Display → relay: switch which live DAW bridge instance is followed (PLAN 13.7b-hostfirst). */
  | { type: 'daw-follow'; instance: string }
  /** Display → network displays: the show itself, the same messages a cast receiver gets. */
  | { type: 'cast'; message: CastMessage }
  /**
   * Display → relay: what colour the plate is, for the lighting rig.
   *
   * The relay turns this into Art-Net, so the par cans washing the room carry
   * the dye's own colour. It stops at the relay — a phone has no use for
   * twenty of these a second — and the browser could not send the UDP itself
   * in any case.
   */
  | {
      type: 'lights'; layers: { colour: string; fill: number }[]; master: number;
      /** The ear's fast readings, 0..1 (`oscOut.ts`'s SOUND_OUT), for OSC out (PLAN.md 13.5-osc); absent while nothing is heard. */
      sound?: Record<string, number>;
      /** The ear's bands, 0..1, low to high. */
      bands?: number[];
      /** The beat clock's tempo, 0 before it has one. */
      bpm?: number;
      /** How the liquid moves, in `docs/link.md`'s units, sent while somebody listens (PLAN 61a-4). */
      motion?: PlateMotion | null;
      /** Sampled spatial zone colours (5 stage areas + 8-point edge ring) for small-club lights (PLAN 63-4). */
      zones?: PlateZones | null;
    }
  /**
   * A TV at home (PLAN 12-tv, lib/tvFeed.ts). Relay → display: a TV joined,
   * under an id the relay made for its socket; a TV left. Relay → TV: the show
   * is here (a display joined) or gone (the last display left), so a TV
   * playing films while the laptop is off goes live when it comes on.
   */
  | { type: 'tv-join'; id: string }
  | { type: 'tv-leave'; id: string }
  | { type: 'tv-show'; here: boolean }
  /**
   * The offer, the answer and the ICE candidates, both ways through the relay.
   * Display → relay carries `to` (the TV's id); the relay hands the TV the
   * signal alone. TV → relay carries the signal alone; the relay adds `from`.
   */
  | { type: 'tv-signal'; to?: string; from?: string; signal: TvSignal }
  /**
   * Pairing a TV by four digits (PLAN 12-tv-2, server/tv-pairing.js). Relay →
   * the TV asking: the digits to show. Relay → display: who is asking, and
   * how many TVs hold a key, on every change and on hello. Display → relay:
   * Allow, No, or forget every paired TV; the relay takes them from the
   * laptop's own page only. Relay → the TV allowed: its own key, to keep.
   */
  | { type: 'tv-code'; code: string }
  | { type: 'tv-pairing'; asks: { id: string; code: string }[]; paired: number }
  | { type: 'tv-allow'; id: string }
  | { type: 'tv-refuse'; id: string }
  | { type: 'tv-forget' }
  | { type: 'tv-key'; key: string }
  /**
   * Gadgets (PLAN 61a-2, docs/link.md "Inside the laptop", server/devices.js).
   * Relay → display, on hello and on every change: the switch, who is asking
   * with which digits, and every gadget let in. Never a key. Display → relay:
   * the rest, which the relay takes from the laptop's page alone.
   */
  | { type: 'device-list'; on: boolean; asks: GadgetAsk[]; devices: Gadget[] }
  | { type: 'devices-on'; on: boolean }
  | { type: 'device-allow'; id: string; mode: GadgetMode }
  | { type: 'device-refuse'; id: string }
  | { type: 'device-mode'; id: string; mode: GadgetMode }
  | { type: 'device-forget'; id: string }
  /**
   * Other people's add-ons (PLAN 61c-1, server/addons.js). Display → relay:
   * one is on, one message its script sent (as its text, unread by the page),
   * one is over. Relay → that display: whether it may be, the guard's answer,
   * the feed and the beat of docs/link.md while it has any on, and one ended
   * from there.
   */
  | { type: 'addon-on'; addon: string }
  | { type: 'addon-say'; addon: string; say: string }
  | { type: 'addon-off'; addon: string }
  | { type: 'addon-in'; addon: string; ok: boolean; reason?: string; words?: string }
  | { type: 'addon-answer'; addon: string; answer: { type: 'answer'; id: number | null; ok: boolean; reason?: string; words?: string } }
  | { type: 'addon-feed'; feed: Record<string, unknown> }
  | { type: 'addon-beat'; beat: { type: 'beat'; t: number; n: number } }
  | { type: 'addon-out'; addon: string; reason: 'off' | 'flood' | 'licence' }
  /**
   * The TV's remote picks the look (PLAN 12-tv-remote, server/tv-remote.js).
   * Relay → TV: the laptop's presets in its order, and the live one, when
   * either changes and when the TV joins. TV → relay: play this one, which
   * the relay hands the display as `preset` if the laptop listed it.
   */
  | { type: 'tv-looks'; presets: { id: string; name: string }[]; active: string | null; /** The plate is dark on purpose (Blackout, the dimmer at nothing): no idle ember. Absent from an older relay. */ dark?: boolean }
  | { type: 'tv-pick'; presetId: string }
  /*
    Guests (PLAN 14m-guest, server/guests.js): somebody handed the liquid and
    nothing else. The show's own key opens the whole desk, so it cannot be
    given to a singer or printed on a card; a guest's key opens a socket whose
    only words are `drop`, `blow` and `finger`, held to a rate and a level by
    the relay and landed on the plate the desk chose. What a guest sends is
    never passed on as it came: the relay writes the `guest` message itself
    from the few fields it checked.
  */
  /** Desk or phone → relay: let guests in or put them all out, how hard their hands land (0..1), the plate a new one gets. */
  | { type: 'guests-set'; open?: boolean; level?: number; plate?: number }
  /** Desk or phone → relay: move one guest to a plate of their own (PLAN 36f). */
  | { type: 'guest-plate'; id: number; plate: number }
  /** Relay → desk and phone, on joining and at every change. `key` is null while guests are out. */
  | ({ type: 'guests' } & GuestsStatus)
  /** Relay → a guest: which guest they are, the plate they play and the level. */
  | { type: 'guest-you'; n: number; plate: number; level: number }
  /** Relay → display: a guest's hand, checked, scaled by the level and put on their plate. `x`,`y` are the wall's; `dye` counts in PALETTE. */
  | {
      type: 'guest'; guest: number; do: 'drop' | 'blow' | 'finger';
      x: number; y: number; layer: number; amount: number; dx?: number; dy?: number; dye?: number;
    }
  /** Display → relay: a beat the plate pressed on, sent the frame it lands, while OSC out is on. Stops at the relay. */
  | { type: 'beat' }
  /**
   * Relay → display: where OSC out goes and whether it is sending (PLAN.md
   * 13.5-osc). Sent on hello, which is how a page learns there is a show
   * server to switch it on at; `pro` false means the server holds its packets.
   */
  | {
      type: 'osc-out'; on: boolean; target: string | null; pro: boolean; says: string;
      /** Off because someone switched it off (this page, another, the Mac app), not because the server has just started: the page does not switch it back on. */
      stopped?: boolean;
    }
  /** Display → relay: OSC out on at `target` ("host:port"), or off. The relay takes it from the laptop's own page only. */
  | { type: 'osc-out-enable'; on: boolean; target?: string }
  /**
   * Relay → display: live Stage Lights (Art-Net out) state (PLAN 63-1). Sent on
   * hello so Settings → Stage and the phone know a show server is present; `pro`
   * false means the server holds packets until a Pro licence is active.
   */
  | {
      type: 'lights-out'; on: boolean; protocol?: 'artnet' | 'sacn'; artSync?: boolean; sacnMulticast?: boolean;
      host: string; port: number; universe: number;
      count: number; start: number; order: string; rate: number; ceiling: number;
      energy?: number; flashLimit?: boolean; fadeMs?: number; rig?: VenueRig | null;
      locating: boolean; locatingGroupId?: string | null; pro: boolean; says: string; stopped?: boolean;
    }
  /** Display → relay (or phone remote for ceiling/energy): update Stage Lights config or venue rig patch. */
  | {
      type: 'lights-out-config'; on?: boolean; protocol?: 'artnet' | 'sacn'; artSync?: boolean; sacnMulticast?: boolean;
      host?: string; port?: number; universe?: number;
      count?: number; start?: number; order?: string; rate?: number; ceiling?: number;
      energy?: number; flashLimit?: boolean; fadeMs?: number; rig?: VenueRig | null;
    }
  /** Display or phone remote → relay: flash whole rig or one fixture group (`groupId`) at 50% white, or cancel (`on: false`). */
  | { type: 'lights-out-locate'; on?: boolean; groupId?: string | null }
  /** Relay → display, when a controller joins and needs a snapshot. */
  | { type: 'request-state' }
  /**
   * The relay clock (lib/relayClock.ts, PLAN 54i-2b). A display or a phone
   * sends `t0` on its own clock; the relay answers that socket alone with its
   * own `performance.now()` as `t1`, and relays neither. A hand message
   * (`HAND_MESSAGES`) may then carry `at`, when the hand began, on the
   * relay's clock: the phone stamps it once its clock is known, the relay
   * stamps OSC's from the bundle's timetag or its arrival, and the display
   * maps it onto its own clock for Input Delay. A message without it is
   * stamped as it arrives, as before.
   */
  | { type: 'clock-ping'; t0: number }
  | { type: 'clock-pong'; t0: number; t1: number }
  /** Display → controllers (full snapshot, or incremental delta from `base` to `v`). */
  | { type: 'state'; state: RemoteState; v?: number; base?: undefined }
  | { type: 'state'; state: RemoteStateDelta; v: number; base: number }
  /**
   * Controller → relay: this phone dropped a delta whose `base` was not the
   * version it holds, so send it one whole snapshot. The relay answers from
   * the copy it keeps of each display's state, so a phone asking costs the
   * laptop nothing, and only asks the laptop when it has no copy yet.
   */
  | { type: 'resync' }
  /** Controller → display. */
  | { type: 'patch'; settings: Partial<VisualizerSettings> }
  /**
   * The laptop's page says a person moved these settings there (PLAN 61a-10,
   * 44d-4, docs/link.md "A hand at the laptop"). Display → relay only; the
   * relay stops any glide on those keys, holds them as the performer's for ten
   * seconds, and passes the message to nobody.
   */
  | { type: 'hand-moved'; settings: Partial<VisualizerSettings> }
  /**
   * The phone controller's Songs screen (PLAN 12-ctl-1), controller → display:
   * arm a set item for the next Go, as tapping its row on the desk does; run
   * or stop a song's show; the Songs panel's Follow songs switch.
   */
  | { type: 'cue-set-item'; id: string }
  | { type: 'song-run'; id: string }
  | { type: 'song-stop' }
  | { type: 'song-follow'; on: boolean }
  | { type: 'song-hear-again'; id: string }
  /**
   * The owner's assistant (PLAN 44b–44d; the relay's guard is
   * `server/assistant.js`, the program the assistant talks to
   * `mcp/chromaglass-mcp.js`). Only the relay's guard sends the first two to
   * the display, and the relay drops either from anyone else, so a phone can
   * still end a stream and never start one.
   *
   * `cue-look`: arm a look the assistant made, a base from the library with
   * its own settings over it (`lib/assistantLook.ts`), for the performer's Go.
   * `assistant-live`: start the live stream to the saved destinations, or the
   * test ones, or only those `names` names (44j); Full mode only.
   * `assistant-sound`: change the sound source (44j), Full mode, on air too
   * since 44j-2 (the stream follows it); `device` names the microphone's
   * input from the state's `sound.inputs`, or `default` (44k-12), and
   * `answer` is the number the display's answer comes back under. The rest pass between the relay and the
   * assistant and never reach the display: the switch's mode, the guard's
   * answer to a numbered message, and Undo.
   */
  | { type: 'cue-look'; name: string; base: string | null; settings: Partial<VisualizerSettings> }
  | { type: 'assistant-live'; test: boolean; names?: string[] }
  | { type: 'assistant-sound'; source: 'none' | 'microphone' | 'system' | 'simulated' | 'drone'; device?: string; answer?: number }
  | { type: 'assistant-mode'; mode: 'off' | 'suggest' | 'play' | 'full' }
  | { type: 'assistant-reply'; id: number | string; ok: boolean; reason?: string }
  | { type: 'assistant-undo' }
  /**
   * The owner's assistant (PLAN 44c-4, 44f), relayed only from the guard. A
   * still: one frame up to 1280 wide, answered as a `picture` with
   * `still: true` (lib/padPicture.ts). A song action: a *when* and a *what*
   * added to the show of the song playing now, as a cue pinned on the score
   * is (lib/songShows.ts `parseSongAction`, app/songCue.ts).
   */
  | { type: 'assistant-still'; width: number }
  | { type: 'song-action'; when: unknown; what: unknown; answer?: number }
  /**
   * The owner's assistant (PLAN 44k-7, 44k-8), relayed only from the guard.
   * The tempo: a typed bpm (60 to 200, the beat clock's range), a tap, or
   * back to the ear; Link on or off and whether Live's transport moves the
   * Sequence (Full). The Sequence: choose one by its id (as the state's
   * `sequencer.sequences` lists them), or go to a stage by its number from
   * 0, one or the other in a message.
   */
  | { type: 'assistant-tempo'; do: 'bpm' | 'tap' | 'heard'; bpm?: number }
  | { type: 'assistant-link'; on?: boolean; transport?: boolean }
  | { type: 'assistant-seq'; select?: string; stage?: number }
  /**
   * The set list and the song shows from the owner's assistant (PLAN 44k-3,
   * 44k-5), relayed only from the guard. Each carries `answer`, the number
   * the display's `assistant-answer` comes back under: the guard can say a
   * call is allowed, only the display can say it was done (44f-4).
   */
  | { type: 'assistant-set'; do: string; item?: number; look?: string; seconds?: number; answer?: number }
  | { type: 'assistant-songs'; do: string; show?: string | null; actionId?: string; to?: string; seconds?: number; on?: boolean; answer?: number }
  /**
   * The music player from the owner's assistant (PLAN 44k-2), relayed only
   * from the guard, with `answer`: a shelf track by its title, a file as the
   * show server's own address for it (`url`, server/assistantMusic.js; the
   * path itself never reaches the page), play, pause, seek, loop, close.
   */
  | { type: 'assistant-music'; do: string; track?: string; url?: string; name?: string; seconds?: number; on?: boolean; answer?: number }
  /** Calibrate, the song detector and Listen from the owner's assistant (PLAN 44k-10), relayed only from the guard, with `answer`. */
  | { type: 'assistant-ear'; do: string; on?: boolean; title?: string; artist?: string; answer?: number }
  /** Recording's options and a Take replayed, stopped or deleted, from the owner's assistant (PLAN 44k-11), relayed only from the guard, with `answer`. */
  | { type: 'assistant-record'; do: string; makes?: string; quality?: string; fps?: number; format?: string; sound?: boolean; take?: number; id?: string; answer?: number }
  /** Film, pours, the room camera and the mark from the owner's assistant (PLAN 44k-13), relayed only from the guard, with `answer`; a file as the show server's own address for it (`url`, server/assistantMedia.js). */
  | { type: 'assistant-media'; do: string; url?: string; name?: string; kind?: 'image' | 'video'; camera?: string; on?: boolean; answer?: number }
  /** OSC out and MIDI from the owner's assistant (PLAN 44k-14), relayed only from the guard, with `answer`; OSC in and Syphon are the relay's own. */
  | { type: 'assistant-outputs'; do: string; on?: boolean; target?: string; input?: string; output?: string; answer?: number }
  /** The projector and the wall from the owner's assistant (PLAN 44k-15), relayed only from the guard, with `answer`; the geometry already judged there (server/assistantProjector.js). */
  | { type: 'assistant-projector'; do: string; on?: boolean; mode?: string; wall?: Record<string, unknown>; answer?: number }
  /** The desk from the owner's assistant (PLAN 44k-16, 44k-17), relayed only from the guard (server/assistantDesk.js), with `answer`; names and ids are found on the page. */
  | { type: 'assistant-desk'; do: string; verb?: string; tab?: string; op?: string; name?: string; by?: number; copyOf?: string; panel?: string; slot?: string; index?: number; plate?: string; surface?: string; key?: string; on?: boolean; hand?: Record<string, unknown>; view?: Record<string, unknown>; answer?: number }
  /** The set list and the sequences built from the owner's assistant (PLAN 44k-16a), relayed only from the guard (server/assistantEdit.js), with `answer`; names are found on the page (app/editNow.ts), which reads every field as untrusted. */
  | { type: 'assistant-edit'; of?: string; op: string; answer?: number; [field: string]: unknown }
  /** The display's word on one of the above, or a song action: done, or why not, and what a read found. To the assistant only. */
  | { type: 'assistant-answer'; answer: number; ok: boolean; reason?: string; data?: unknown }
  | { type: 'preset'; presetId: string }
  /**
   * A song's name and credit as rows (PLAN 37x-10c, `lib/pourText.ts`), at
   * the top of each track in a live set, through the relay's guard (the
   * assistant's `pour_text`) or from a phone one build older. Poured onto
   * the plate as ink until the owner shelved that (37x-10m); the display now
   * shows it as the corner caption (`rowsCaption`), reading it with
   * `parsePourText` whoever sent it. `colour` is kept on the wire, unread.
   */
  | { type: 'pour-text'; rows: { text: string; weight?: number }[]; colour?: string }
  /**
   * A song's credit shown as the corner caption over the plate and burned
   * into the live stream (PLAN 37x-10j, `lib/songCaption.ts`): the artist,
   * the title, and the album and label when known, as a music channel's
   * card of the early 1980s, for about seven seconds. The display reads it
   * with `parseSongCaption` whoever sent it.
   */
  | { type: 'song-title'; title: string; artist?: string; album?: string; label?: string }
  /**
   * Arm a look without sending it. `null` disarms.
   *
   * Separate from `preset` on purpose: `preset` applies, which cuts the plate
   * to clean glass, and a phone in a pocket should not be able to do that to
   * a room by accident. Arm, then Go.
   */
  | { type: 'cue'; presetId: string | null }
  | { type: 'action'; action: RemoteAction }
  /**
   * The remote phone's Score controls (PLAN 28h-5), controller → display:
   * nudge the song's clock, pin a cue onto the current song's show, or remove
   * a cue from it.
   */
  | { type: 'song-score'; do: 'nudge'; deltaSec: number }
  | { type: 'song-score'; do: 'nudge-section'; kind: NudgeKind }
  | { type: 'song-score'; do: 'nudge-reset' }
  | { type: 'song-score'; do: 'pin'; when: ActionWhen; what: ActionWhat }
  | { type: 'song-score'; do: 'remove'; actionId: string }
  /** Switch a drawn automation lane on or off from the phone (PLAN 34e). */
  | { type: 'song-lane'; do: 'toggle'; laneId: string; enabled: boolean }
  /**
   * The phone as a projectionist: a finger on its pad blows air or drops dye
   * at that point of the plate (normalised, y up), on the layer it holds;
   * its tilt rocks the plate. A pen adds `amount` (pressure) and, for a blow,
   * the direction it leans (`dx`/`dy`).
   *
   * `wall` says the point is the wall's own (the picture as it is drawn,
   * normalised, y up), not the plate's (PLAN 8-draw-a). They differ: the
   * wall shows the middle of a plate half again as wide as the wall (1/1.5
   * of it across a 16:9 frame, 0.375 of it up), turned with the dish and
   * magnified by the closeup, so a pad mapped onto the plate put a touch at
   * the frame's top edge on plate y = 1, off the wall, and only the middle
   * landed where the finger was. The display maps a wall point through its
   * own camera, as it does its own pointer; without the flag (OSC, an older
   * remote) the point is the plate's, as it always was.
   */
  | { type: 'blow'; x: number; y: number; layer: number; amount?: number; dx?: number; dy?: number; wall?: boolean }
  | { type: 'drop'; x: number; y: number; layer: number; amount?: number; color?: string; wall?: boolean; dye?: number }
  | { type: 'spray'; x: number; y: number; layer: number; amount?: number; color?: string; wall?: boolean }
  | { type: 'splatter'; x: number; y: number; layer: number; amount?: number; color?: string; wall?: boolean }
  | { type: 'pour'; x: number; y: number; layer: number; amount?: number; dx?: number; dy?: number; color?: string; wall?: boolean }
  | { type: 'streak'; x: number; y: number; layer: number; amount?: number; dx?: number; dy?: number; color?: string; wall?: boolean }
  /** A hand pressing the top glass: the film thins under it and the dye spreads out in a ring. */
  | { type: 'press'; x: number; y: number; layer: number; amount?: number; wall?: boolean }
  /**
   * A finger drawn through the liquid, carrying what it touches and mixing
   * two bottles that refuse each other. `dx`/`dy` are the stroke's direction;
   * without them there is no drag, because you mix by moving.
   */
  | { type: 'finger'; x: number; y: number; layer: number; amount?: number; dx?: number; dy?: number; wall?: boolean }
  /** A magnet held under the glass where the finger is, pulling ferrofluid toward it. */
  | { type: 'magnet'; x: number; y: number; layer: number; amount?: number; wall?: boolean }
  /**
   * A finger on the dish (the Spin tool, PLAN §22): the dish turns under it
   * as it goes round the middle, and holds still while it holds still. Sent
   * all the time the finger is down, since a finger that stops is a brake;
   * the display lets go a quarter of a second after the last one. `id` is
   * the finger (its pointer id), so two fingers are two hands.
   */
  | { type: 'spin'; x: number; y: number; layer: number; amount?: number; id?: number; wall?: boolean }
  /**
   * A stir bar held under the glass (PLAN 47f): a spinning magnetic bar
   * where the finger is, turning at `amount` of its top rate. Sent all the
   * time the finger is down, like Spin; the display lets the bar run down a
   * quarter of a second after the last one. `id` is the finger.
   */
  | { type: 'stirbar'; x: number; y: number; layer: number; amount?: number; id?: number; wall?: boolean }
  /** A ring fired into the liquid (PLAN 56-1a): from (x, y), along (dx, dy), or with neither in toward the middle. Sent once, as the finger lifts. */
  | { type: 'rings'; x: number; y: number; layer: number; amount?: number; dx?: number; dy?: number; wall?: boolean }
  | { type: 'tilt'; x: number; y: number }
  /** The tablet paints with a colour of its own choosing: the display's selected dye takes it. */
  | { type: 'dye'; color: string }
  /**
   * The tablet reaches for a different bottle. Soap, milk, silicone and
   * glycerine are not colours — they change what the plate does where they
   * land — so picking one from the pad has to set the display's *liquid*,
   * not its dye. An id the display does not know is ignored.
   */
  | { type: 'liquid'; id: string }
  /**
   * The remote's Pads grid (PLAN 30c-1): a pad held on the laptop's plate
   * (`hit`, `press`, `lift`) or Track Select picking into the laptop's hand
   * (`pick`), routed through `padDoor()` in `useRemote`.
   */
  | { type: 'pad-hold'; do: 'hit'; key: number; target: PadTarget; squeeze: number }
  | { type: 'pad-hold'; do: 'press'; key: number; squeeze: number }
  | { type: 'pad-hold'; do: 'lift'; key: number }
  | { type: 'pad-hold'; do: 'pick'; target: HandTarget | { kind: 'dye'; paletteIndex: number } }
  /**
   * Remote → display: "I am on Draw; send me the wall, this wide" (PLAN
   * 8-draw-a, lib/padPicture.ts). A lease: renewed every second, lapsed
   * after three, so nothing has to say goodbye.
   */
  | { type: 'pad-picture'; width: number }
  /**
   * Display → remotes: the wall as the laptop drew it, a small JPEG as a data
   * URL. `aspect` is the canvas's own (width over height), so the remote's
   * frame takes the wall's shape rather than a 16:9 it assumed.
   */
  | { type: 'picture'; src: string; w: number; h: number; aspect: number; seq: number; still?: true };

/**
 * Build the ws:// URL for the relay: the page's own origin, which is the show
 * server that served it, or, for the iPhone app's remote only, the laptop the
 * app was pointed at with `?relay=` (its own origin has no relay behind it;
 * see `lib/appLink.ts`).
 *
 * Only that one case follows `?relay=`. The laptop's display and a network
 * display learn the show key from their own origin and then open this
 * socket, so if they followed a relay named in the address, one crafted link
 * opened on the laptop would hand its key, and the show, to whatever host
 * the link named (found in review, and checked by `npm run applink`). A
 * controller outside the app has no reason to go anywhere but home either.
 */
export function remoteSocketUrl(role: 'display' | 'controller' | 'mirror' | 'tv' | 'guest'): string {
  const relay = role === 'controller' && isPhoneApp() ? relayFromUrl() : null;
  if (relay) return relaySocketUrl(relay, REMOTE_WS_PATH);
  const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${scheme}//${window.location.host}${REMOTE_WS_PATH}`;
}

/**
 * Is there a relay behind this origin at all? A failed WebSocket handshake is
 * logged by the browser as an error no script can silence, so the display asks
 * this first. A static host answers with the SPA fallback (index.html, 200),
 * which fails the JSON check; only the show server returns the marker.
 */
export async function probeRelay(): Promise<boolean> {
  return (await relayInfo()) !== null;
}

export interface RelayInfo {
  port: number;
  /** The show server's LAN addresses, for the URL a network display opens. */
  hosts: string[];
  /**
   * The laptop's own name on the network (`<name>.local`), which answers on every
   * link it has: the one address right for an iPad on a cable and a phone on the
   * Wi-Fi alike (PLAN 54n-4b). Null when it has none to give.
   */
  name: string | null;
  /** The show key, given only to the machine the server runs on; phones and displays carry it in their URL. */
  key: string | null;
  /**
   * The display's own key (PLAN 14m), also given only to the machine the server
   * runs on. The display role sends the show to every network display and hears
   * every phone, so it no longer takes the eight-digit key a phone carries: a
   * phone that read the key off the QR code could otherwise say it was the laptop.
   * It is a fresh 32-hex-digit key each launch, never shown or put in a URL.
   */
  displayKey: string | null;
  /**
   * The port the show server also serves https on, for network displays (PLAN
   * 14m-https): a browser runs WebGPU only on a secure page, so a display
   * opened at the http Wi-Fi address cannot start. Null when the server has no
   * certificate (no openssl, or HTTPS_PORT=0).
   */
  httpsPort: number | null;
}

/**
 * The largest message the relay takes (PLAN 14m): it closes a socket that sends
 * more (code 1009) rather than hold a stranger's megabytes. A patch with a few
 * pictures in it is the largest thing a phone or the laptop sends, and is well
 * under this; the sender drops anything over it rather than lose the link.
 */
export const MAX_FRAME_BYTES = 512 * 1024;

/** The show key from this page's own URL (`?key=1234`), if it came with one. */
export function showKeyFromUrl(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('key');
  } catch {
    return null;
  }
}

/** The relay's own description of itself, or null when there is none behind this origin. */
export async function relayInfo(): Promise<RelayInfo | null> {
  try {
    const res = await fetch(REMOTE_INFO_PATH, { cache: 'no-store' });
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return null;
    const body = (await res.json()) as { chromaglass?: unknown; port?: number; httpsPort?: number | null; hosts?: string[]; name?: string | null; key?: string | null; displayKey?: string | null };
    if (body?.chromaglass !== 'relay') return null;
    return {
      port: body.port ?? (Number(window.location.port) || 3000),
      hosts: Array.isArray(body.hosts) ? body.hosts : [],
      name: typeof body.name === 'string' && body.name ? body.name : null,
      key: body.key ?? null,
      displayKey: body.displayKey ?? null,
      httpsPort: typeof body.httpsPort === 'number' && body.httpsPort > 0 ? body.httpsPort : null,
    };
  } catch {
    return null;
  }
}

export type ParsedRemoteGesture =
  | { type: 'blow'; x: number; y: number; layer: number; amount?: number; dx?: number; dy?: number; wall?: boolean }
  | { type: 'drop'; x: number; y: number; layer: number; amount?: number; color?: string; wall?: boolean }
  | { type: 'spray'; x: number; y: number; layer: number; amount?: number; color?: string; wall?: boolean }
  | { type: 'splatter'; x: number; y: number; layer: number; amount?: number; color?: string; wall?: boolean }
  | { type: 'pour'; x: number; y: number; layer: number; amount?: number; dx?: number; dy?: number; color?: string; wall?: boolean }
  | { type: 'streak'; x: number; y: number; layer: number; amount?: number; dx?: number; dy?: number; color?: string; wall?: boolean }
  | { type: 'press'; x: number; y: number; layer: number; amount?: number; wall?: boolean }
  | { type: 'finger'; x: number; y: number; layer: number; amount?: number; dx?: number; dy?: number; wall?: boolean }
  | { type: 'magnet'; x: number; y: number; layer: number; amount?: number; wall?: boolean }
  | { type: 'spin'; x: number; y: number; layer: number; amount?: number; id?: number; wall?: boolean }
  | { type: 'stirbar'; x: number; y: number; layer: number; amount?: number; id?: number; wall?: boolean }
  | { type: 'rings'; x: number; y: number; layer: number; amount?: number; dx?: number; dy?: number; wall?: boolean }
  | { type: 'tilt'; x: number; y: number };

/**
 * Pure parser for incoming remote gestures and tilt.
 *
 * Drops malformed gestures (non-finite coordinates, invalid color strings)
 * and clamps tilt to [-1, 1]. Returns null if the gesture is malformed or
 * of an unknown gesture type.
 */
export function parseRemoteGesture(raw: unknown): ParsedRemoteGesture | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const msg = raw as Record<string, unknown>;
  const type = msg.type;
  if (typeof type !== 'string') return null;

  if (type === 'tilt') {
    if (typeof msg.x !== 'number' || !Number.isFinite(msg.x)) return null;
    if (typeof msg.y !== 'number' || !Number.isFinite(msg.y)) return null;
    return {
      type: 'tilt',
      x: Math.max(-1, Math.min(1, msg.x)),
      y: Math.max(-1, Math.min(1, msg.y)),
    };
  }

  if (
    type !== 'blow' && type !== 'drop' && type !== 'spray' && type !== 'splatter'
    && type !== 'pour' && type !== 'streak' && type !== 'press' && type !== 'finger'
    && type !== 'magnet' && type !== 'spin' && type !== 'stirbar' && type !== 'rings'
  ) {
    return null;
  }

  if (typeof msg.x !== 'number' || !Number.isFinite(msg.x)) return null;
  if (typeof msg.y !== 'number' || !Number.isFinite(msg.y)) return null;

  const layer = typeof msg.layer === 'number' && Number.isFinite(msg.layer) ? msg.layer : 0;
  const amount = typeof msg.amount === 'number' && Number.isFinite(msg.amount) ? msg.amount : undefined;
  const wall = msg.wall === true ? true : undefined;
  const finiteOrUndef = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

  switch (type) {
    case 'blow': {
      return { type: 'blow', x: msg.x, y: msg.y, layer, amount, dx: finiteOrUndef(msg.dx), dy: finiteOrUndef(msg.dy), wall };
    }
    case 'drop':
    case 'spray':
    case 'splatter': {
      if (msg.color !== undefined && (typeof msg.color !== 'string' || msg.color.length > 9)) {
        return null;
      }
      const color = typeof msg.color === 'string' ? msg.color : undefined;
      return { type, x: msg.x, y: msg.y, layer, amount, color, wall };
    }
    case 'pour':
    case 'streak': {
      if (msg.color !== undefined && (typeof msg.color !== 'string' || msg.color.length > 9)) {
        return null;
      }
      const color = typeof msg.color === 'string' ? msg.color : undefined;
      return { type, x: msg.x, y: msg.y, layer, amount, dx: finiteOrUndef(msg.dx), dy: finiteOrUndef(msg.dy), color, wall };
    }
    case 'press': {
      return { type: 'press', x: msg.x, y: msg.y, layer, amount, wall };
    }
    case 'finger': {
      return { type: 'finger', x: msg.x, y: msg.y, layer, amount, dx: finiteOrUndef(msg.dx), dy: finiteOrUndef(msg.dy), wall };
    }
    case 'magnet': {
      return { type: 'magnet', x: msg.x, y: msg.y, layer, amount, wall };
    }
    case 'spin':
    case 'stirbar': {
      const id = typeof msg.id === 'number' && Number.isInteger(msg.id) ? msg.id : undefined;
      return { type, x: msg.x, y: msg.y, layer, amount, id, wall };
    }
    case 'rings': {
      return { type: 'rings', x: msg.x, y: msg.y, layer, amount, dx: finiteOrUndef(msg.dx), dy: finiteOrUndef(msg.dy), wall };
    }
  }
}

export type PadHoldMessage = Extract<RemoteMessage, { type: 'pad-hold' }>;

/**
 * Pure parser for incoming `pad-hold` messages from a remote controller
 * (PLAN 30c-1). Validates keys, clamps squeeze to [0, 1], and checks pad
 * and hand targets with `cleanPadTarget` so untrusted socket frames cannot
 * reach past the grid's own targets.
 */
export function parsePadHold(raw: unknown): PadHoldMessage | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const msg = raw as Record<string, unknown>;
  if (msg.type !== 'pad-hold') return null;

  const validKey = (k: unknown): k is number => typeof k === 'number' && Number.isInteger(k) && k >= 0 && k <= 127;
  const clamp01 = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : null;

  switch (msg.do) {
    case 'hit': {
      if (!validKey(msg.key) || typeof msg.target !== 'object' || msg.target === null) return null;
      const squeeze = clamp01(msg.squeeze);
      if (squeeze === null) return null;
      const target = cleanPadTarget(msg.target as Record<string, unknown>);
      if (!target || target.kind !== 'pad') return null;
      return { type: 'pad-hold', do: 'hit', key: msg.key, target, squeeze };
    }
    case 'press': {
      if (!validKey(msg.key)) return null;
      const squeeze = clamp01(msg.squeeze);
      if (squeeze === null) return null;
      return { type: 'pad-hold', do: 'press', key: msg.key, squeeze };
    }
    case 'lift': {
      if (!validKey(msg.key)) return null;
      return { type: 'pad-hold', do: 'lift', key: msg.key };
    }
    case 'pick': {
      if (typeof msg.target !== 'object' || msg.target === null) return null;
      const t = msg.target as Record<string, unknown>;
      if (t.kind === 'dye') {
        if (typeof t.paletteIndex !== 'number' || !Number.isInteger(t.paletteIndex) || t.paletteIndex < 0 || t.paletteIndex >= 64) {
          return null;
        }
        return { type: 'pad-hold', do: 'pick', target: { kind: 'dye', paletteIndex: t.paletteIndex } };
      }
      const target = cleanPadTarget(t);
      if (!target || target.kind !== 'hand') return null;
      return { type: 'pad-hold', do: 'pick', target };
    }
    default:
      return null;
  }
}

