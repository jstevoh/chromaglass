import type { EngineStatus } from '../../lib/platform';
import type { Cue } from './deskProps';

export interface StageSlotLive {
  name: string;
  blackout: boolean;
}

export interface StageSlotArmed {
  name: string | null;
}

export interface StageSlotEar {
  label: string;
  listening: boolean;
  deaf: boolean;
}

export interface StageSlotWall {
  label: string;
  connected: boolean;
  previewHeld: boolean;
}

export interface StageSlotLost {
  items: string[];
  count: number;
}

/**
 * Snapshot backing the one fixed status strip on both desk and phone (PLAN 54i-11).
 * Five slots in fixed order: live, armed, what the ear hears, what the wall shows,
 * and anything lost.
 */
export interface StageStatus {
  live: StageSlotLive;
  armed: StageSlotArmed;
  ear: StageSlotEar;
  wall: StageSlotWall;
  lost: StageSlotLost;
}

export interface StageStatusInput {
  liveName: string | null;
  blackout: boolean;
  armedName: string | null;
  audioSource: string;
  earDeaf: boolean;
  musicTrackTitle: string | null;
  musicPlaying: boolean;
  bpm: number;
  projectorMode: string;
  projectorLabel: string | null;
  wallPreviewHeld: boolean;
  filmCameraLost: boolean;
  missingCues: number;
  engineStatus: EngineStatus | null;
  flashRule: 'flash' | 'red' | null;
  /**
   * The Lost slot's words for a Metal helper the Mac app lost this launch
   * (`HelperLost.item` from `plateMac.ts`, PLAN 13-native-6b-14j), or null.
   * Optional so a caller that never runs under the app need not say it.
   */
  helperLost?: string | null;
}

export function isStageMode(settings: { stageMode?: number } | null | undefined): boolean {
  return (settings?.stageMode ?? 0) > 0.5;
}

/**
 * Mirrors Stage mode onto `document.documentElement` so CSS theme tokens in
 * `index.css` dim both the desktop desk and the phone surfaces uniformly without
 * touching the plate canvas.
 */
export function applyStageModeAttr(on: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (on) root.dataset.stageMode = 'true';
  else delete root.dataset.stageMode;
}

/**
 * A slot's label read as its state and its detail (Laws of UX pass, 55-2,
 * 2026-12-23). At 1280 x 800 the desk's strip is 550 px wide and it cut every
 * label it carried ("Projector · live" read "Pr…", "Ear off" read "Ear o…"),
 * so the label that mattered on stage was the part lost. Every label is now
 * written state first, then ` · ` and its detail ("Live · Projector",
 * "Quiet · Input", "Paused · Song"), and a narrow strip draws only the part
 * before the first ` · `, the whole label kept for hover. Splitting a string
 * the model already writes, rather than a state field beside the label, keeps
 * `StageStatus` the shape the phone already reads.
 */
export function slotState(label: string): { state: string; detail: string } {
  const at = label.indexOf(' · ');
  return at < 0 ? { state: label, detail: '' } : { state: label.slice(0, at), detail: label.slice(at + 3) };
}

function earSummary(input: StageStatusInput): StageSlotEar {
  const { audioSource, earDeaf, musicTrackTitle, musicPlaying, bpm } = input;
  if (audioSource === 'none') {
    return { label: 'Ear off', listening: false, deaf: false };
  }
  const sourceLabel = audioSource === 'simulated'
    ? 'Band'
    : audioSource === 'music'
      ? (musicTrackTitle ? (musicPlaying ? musicTrackTitle : `Paused · ${musicTrackTitle}`) : 'Music')
      : audioSource === 'system'
        ? 'System'
        : 'Input';
  if (earDeaf) {
    return { label: `Quiet · ${sourceLabel}`, listening: true, deaf: true };
  }
  const bpmPart = bpm > 0 ? ` · ${Math.round(bpm)} bpm` : '';
  return { label: `${sourceLabel}${bpmPart}`, listening: true, deaf: false };
}

function wallSummary(input: StageStatusInput): StageSlotWall {
  const connected = input.projectorMode !== 'off';
  if (!connected) {
    return { label: input.wallPreviewHeld ? 'Desk only · preview held' : 'Desk only', connected: false, previewHeld: input.wallPreviewHeld };
  }
  const target = input.projectorLabel ? input.projectorLabel : 'Projector';
  const mode = input.wallPreviewHeld ? 'Holds live' : 'Live';
  return { label: `${mode} · ${target}`, connected: true, previewHeld: input.wallPreviewHeld };
}

function lostSummary(input: StageStatusInput): StageSlotLost {
  const items: string[] = [];
  if (input.audioSource !== 'none' && input.earDeaf) items.push('Ear quiet');
  if (input.filmCameraLost) items.push('Film camera');
  if (input.missingCues > 0) {
    items.push(input.missingCues === 1 ? '1 cue missing' : `${input.missingCues} cues missing`);
  }
  if (input.flashRule) {
    items.push(input.flashRule === 'red' ? 'Red flash limit' : 'Flash limit');
  }
  // The Metal plate first among the engine's losses: when the helper went the
  // page's own engine took over, so "GPU unavailable" or "Solver slow" below,
  // if either shows, is about that engine, and the reader needs the first to
  // read the second.
  if (input.helperLost) items.push(input.helperLost);
  const st = input.engineStatus;
  if (st) {
    if (st.engine === 'none' && st.gpuUnavailable) {
      items.push('GPU unavailable');
    } else if (st.stepsPerSec > 0 && st.stepsPerSec < (st.stepRate > 0 ? st.stepRate : 60) * 0.95) {
      items.push('Solver slow');
    }
  }
  return { items, count: items.length };
}

export function buildStageStatus(input: StageStatusInput): StageStatus {
  const liveLabel = input.blackout ? 'Blackout' : (input.liveName || 'Free');
  return {
    live: { name: liveLabel, blackout: input.blackout },
    armed: { name: input.armedName },
    ear: earSummary(input),
    wall: wallSummary(input),
    lost: lostSummary(input),
  };
}

export function countMissingCues(cues: readonly Cue[]): number {
  let n = 0;
  for (let i = 0; i < cues.length; i++) {
    if (cues[i].missing) n++;
  }
  return n;
}

export function stageStatusEqual(a: StageStatus | undefined, b: StageStatus | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (
    a.live.name !== b.live.name ||
    a.live.blackout !== b.live.blackout ||
    a.armed.name !== b.armed.name ||
    a.ear.label !== b.ear.label ||
    a.ear.listening !== b.ear.listening ||
    a.ear.deaf !== b.ear.deaf ||
    a.wall.label !== b.wall.label ||
    a.wall.connected !== b.wall.connected ||
    a.wall.previewHeld !== b.wall.previewHeld ||
    a.lost.count !== b.lost.count ||
    a.lost.items.length !== b.lost.items.length
  ) return false;
  for (let i = 0; i < a.lost.items.length; i++) {
    if (a.lost.items[i] !== b.lost.items[i]) return false;
  }
  return true;
}
