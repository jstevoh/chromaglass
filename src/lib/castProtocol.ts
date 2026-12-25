/**
 * Casting: the show on a second screen.
 *
 * The receiver — a Chromecast, a wired second display presented through the
 * Presentation API, or a plain popup window — cannot see the sender's canvas.
 * A presentation runs in its own browsing context with no `window.opener`,
 * so the only thing that works everywhere is for the receiver to run the
 * visualizer itself and for the sender to tell it what to draw: the settings
 * as they change, the audio bands thirty times a second, and the one-shot
 * triggers. The pictures then match because the receiver is running the same
 * solver on the same inputs, not because pixels were copied.
 */

import type { VisualizerSettings } from '../types';
import type { OutputConfig } from './outputConfig';
import type { extrasOf } from './userPresets';

/** The BroadcastChannel a popup receiver listens on (same origin, same machine). */
export const CAST_CHANNEL = 'chromaglass-cast';

/** The audio bands the visualizer reads — everything but the raw spectrum. */
export interface CastAudio {
  volume: number;
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  spectralCentroid: number;
  timbre: number;
  complexity: number;
  /** The passage's loudness (AudioData's `passage`), so a breakdown calms the wall as it does the laptop. Absent from an older sender. */
  passage?: number;
}

export interface CastState {
  settings: VisualizerSettings;
  isActive: boolean;
  isAutomated: boolean;
  activeLayer: number;
  seedCount: number;
  clearTrigger: number;
  drainTrigger: number;
  /** The preset last applied and how many times one has been; the receiver re-seeds when the count rises. */
  presetId: string | null;
  presetSeq: number;
  /**
   * What `presetId` carries when it is a saved look: its dyes, pour styles,
   * liquids and the built-in it came from (PLAN 59-53). The receiver has no list
   * of saved looks, and without this it laid a saved look as a bare id.
   */
  presetExtras?: ReturnType<typeof extrasOf> | null;
  /** The user's palette lock as palette indices, or null. */
  harmonyLock: number[] | null;
  /** The picture palette's four dyes when the lock is on it (lib/picturePalette.ts, PLAN 43d): the receiver writes them into its own slots first. */
  pictureDyes?: { r: number; g: number; b: number }[] | null;
  /**
   * The projector's geometry and grade.
   *
   * A network display or a Chromecast runs its own copy of the solver and
   * draws its own frames, so the corner pin the operator set on the laptop
   * has to travel with the rest of the state or that screen alone comes out
   * unsquared. (The HDMI path needs none of this: it mirrors a canvas that
   * has already been through the output pass.)
   */
  output?: OutputConfig;
}

export type CastMessage =
  /**
   * Receiver → sender, on load: send me everything.
   *
   * `build` is the receiver's `castBuildTag()`, so a projector window left
   * from another build can be named (PLAN 14k). Optional because a window
   * from before the field existed does not send it, and the sender reads that
   * as "an older build" too.
   */
  | { type: 'hello'; build?: string }
  /**
   * The receiver is going away — its window was closed or navigated.
   *
   * The sender also polls `window.closed`, but a poll is up to its own
   * interval late and cannot see a receiver presented to another device at
   * all. This says so at the moment it happens, so the Wall dot goes dark and
   * the button is ready again straight away.
   */
  | { type: 'goodbye' }
  /**
   * Receiver → sender: this window mirrors the sender's own canvas (a second
   * display on the same machine), so the sender should render at this size —
   * the projector's pixels — and need not send the show at all.
   */
  | { type: 'stage'; width: number; height: number }
  /** Sender → receiver. */
  | { type: 'state'; state: CastState }
  | { type: 'audio'; audio: CastAudio | null }
  /**
   * The mark: a logo or title card, as a data URL, or null to take it off.
   *
   * The settings that place it travel in `state` like everything else, but the
   * picture itself cannot — the receiver is a separate document running its
   * own copy of the solver and has never seen the file. Sent once when it is
   * loaded and again whenever a receiver says hello, which is the only time it
   * is large; after that the mark costs nothing per frame.
   */
  | { type: 'mark'; dataUrl: string | null }
  /**
   * The photosensitivity warning (PLAN 14r-8, lib/showWarning.ts): milliseconds
   * since it went up, or null when cleared. Sent on the same channel when a
   * show opens or the performer presses Warn, so the projector window draws
   * the same card over its canvas without sharing a document.
   */
  | { type: 'show-warning'; elapsedMs: number | null }
  /**
   * The stand-by card (PLAN 54r-0c-2, lib/liveStandby.ts): up or down. Only
   * the switch travels. The clip is part of the site, so the receiver plays
   * its own copy (components/StandbyLayer.tsx) at the wall's full size, and a
   * receiver on another device needs no picture sent to it. Sent on every
   * press and again, on or off, to a wall that has just arrived: a show that
   * reloaded has no card up, and the wall that waited for it must be told.
   */
  | { type: 'standby'; on: boolean };
