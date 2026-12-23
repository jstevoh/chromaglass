/**
 * Drawn automation lanes per setting, saved with the song map (PLAN 34e).
 *
 * A song's show (`songShows.ts`) fires discrete cues, and the DAW bridge
 * (`dawBridge.ts`) carries a DAW's own lanes. Neither lets a performer draw a
 * continuous curve for a setting directly on the song's timeline. Each lane
 * binds to one of `LEARNABLE_SETTINGS` — the exact same setting registry and
 * travel as MIDI learn (§5) — and stores normalised `(x, v)` control points
 * across the song's duration (`0..1`) in the setting's own `min..max` range.
 *
 * Pure: no DOM, no React, no clock. `SongScore` and `AutomationLanes` share
 * this module with `useSongScore` (playback) and `useRemote` (phone switch),
 * so the curve drawn on the desk is always the curve played back.
 */

import type { VisualizerSettings } from '../types';
import { LEARNABLE_SETTINGS } from './midi.ts';

export interface AutomationSettingSpec {
  key: keyof VisualizerSettings;
  label: string;
  min: number;
  max: number;
  step?: number;
}

/** One point on a drawn lane: normalised song position and setting value. */
export interface AutomationPoint {
  /** 0..1 across the song's duration. */
  x: number;
  /** Setting value inside the bound setting's `[min, max]` travel. */
  v: number;
}

/** A drawn automation curve for one setting, saved on `SongMap.automationLanes`. */
export interface AutomationLane {
  id: string;
  key: keyof VisualizerSettings;
  enabled: boolean;
  /** Sorted ascending by `x`, each in `[0, 1]`, `v` clamped to `[min, max]`. */
  points: AutomationPoint[];
}

export const MAX_AUTOMATION_LANES = 16;
export const MAX_AUTOMATION_POINTS = 256;
/** Adjacent points closer than this share of the song collapse when drawn. */
export const AUTOMATION_MIN_GAP_X = 0.002;
/** Smallest delta that counts as a new setting write during playback. */
export const AUTOMATION_EPSILON = 1e-4;

const SPEC_BY_KEY = new Map<string, AutomationSettingSpec>(
  LEARNABLE_SETTINGS.map((s) => [String(s.key), { key: s.key, label: s.label, min: s.min, max: s.max, step: s.step }]),
);

let laneSeq = 0;
export const newLaneId = (): string => `lane-${Date.now().toString(36)}-${(laneSeq++).toString(36)}`;

/** Look up a bound setting's MIDI-learn spec (label, min, max, step). */
export const settingSpecOf = (key: keyof VisualizerSettings | string): AutomationSettingSpec | undefined =>
  SPEC_BY_KEY.get(String(key));

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));

function snapToSpec(v: number, spec: AutomationSettingSpec): number {
  const clamped = clamp(v, spec.min, spec.max);
  if (spec.step && spec.step > 0) {
    const snapped = spec.min + Math.round((clamped - spec.min) / spec.step) * spec.step;
    return clamp(snapped, spec.min, spec.max);
  }
  return Math.round(clamped * 10000) / 10000;
}

/** Clamp a single `(x, v)` point into `[0, 1]` and the setting's travel. */
export function clampLanePoint(key: keyof VisualizerSettings, p: AutomationPoint): AutomationPoint | null {
  const spec = settingSpecOf(key);
  if (!spec || !Number.isFinite(p.x) || !Number.isFinite(p.v)) return null;
  return {
    x: Math.round(clamp(p.x, 0, 1) * 10000) / 10000,
    v: snapToSpec(p.v, spec),
  };
}

/**
 * Sort points ascending by `x`, clamp to the setting's range, collapse points
 * closer than `AUTOMATION_MIN_GAP_X` (at the first one's `x`, with the later
 * one's value so a redraw wins),
 * and decimate evenly if the list would exceed `MAX_AUTOMATION_POINTS`.
 */
export function normalizeLanePoints(
  key: keyof VisualizerSettings,
  raw: readonly AutomationPoint[],
): AutomationPoint[] {
  const spec = settingSpecOf(key);
  if (!spec || raw.length === 0) return [];
  const tagged: { x: number; v: number; i: number }[] = [];
  for (let i = 0; i < raw.length; i++) {
    const c = clampLanePoint(key, raw[i]);
    if (c) tagged.push({ x: c.x, v: c.v, i });
  }
  if (tagged.length === 0) return [];
  tagged.sort((a, b) => (a.x !== b.x ? a.x - b.x : a.i - b.i));

  /*
    Points closer than the gap merge into one that keeps the cluster's first
    x and takes the later point's value, so a redraw still wins. Taking the
    later point's x as well (as this first did) let the survivor walk: a slow
    drag lays its points about a pixel apart (1/700 of a 700 px lane, under
    the 0.002 gap), each merged into the one before and moved it forward, the
    next move's eraser took it, and the whole stroke collapsed into its last
    point. A drag ramping 0 to 1 from 0.2 to 0.4 kept one point, at 0.4, and
    played 0.875 at 0.3 where it was drawn at 0.5 (`npm run score`). Kept at
    the cluster's start, survivors stay a gap apart, so normalising a lane
    again (every move does) changes nothing.
  */
  const merged: AutomationPoint[] = [];
  for (const pt of tagged) {
    const prev = merged[merged.length - 1];
    if (prev && pt.x - prev.x < AUTOMATION_MIN_GAP_X) {
      merged[merged.length - 1] = { x: prev.x, v: pt.v };
    } else {
      merged.push({ x: pt.x, v: pt.v });
    }
  }
  if (merged.length <= MAX_AUTOMATION_POINTS) return merged;

  const out: AutomationPoint[] = [];
  const lastIdx = merged.length - 1;
  for (let i = 0; i < MAX_AUTOMATION_POINTS; i++) {
    out.push(merged[Math.round((i / (MAX_AUTOMATION_POINTS - 1)) * lastIdx)]);
  }
  return out;
}

/** Validate untrusted lanes from IndexedDB, remote messages or imported files. */
export function parseAutomationLanes(raw: unknown): AutomationLane[] {
  if (!Array.isArray(raw)) return [];
  const out: AutomationLane[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (out.length >= MAX_AUTOMATION_LANES) break;
    const o = item as Partial<AutomationLane> | null;
    if (!o || typeof o.key !== 'string') continue;
    const spec = settingSpecOf(o.key);
    if (!spec) continue;
    const id = typeof o.id === 'string' && o.id ? o.id : newLaneId();
    if (seen.has(id)) continue;
    seen.add(id);
    const pts = Array.isArray(o.points)
      ? normalizeLanePoints(spec.key, o.points.filter((p): p is AutomationPoint => !!p && typeof p === 'object'))
      : [];
    out.push({
      id,
      key: spec.key,
      enabled: typeof o.enabled === 'boolean' ? o.enabled : true,
      points: pts,
    });
  }
  return out;
}

/**
 * A song map's lanes as they come back from IndexedDB, put through
 * `parseAutomationLanes`. A map reaches the store from a show kit someone
 * sent (`importShowKit` writes its song maps as they are) as well as from
 * this app's own saves, and nothing else reads the lanes before
 * `sampleLanesAt` turns them into settings. Fed straight to it, a lane whose
 * `points` is a string (or holds a point with no `x`) samples to NaN, and the
 * playback loop writes that NaN into the setting the lane is bound to: the
 * Dimmer, say, which then draws nothing until the look is reloaded. So
 * `getSongMap` hands every map through here, the one door a stored map comes
 * back by. A map with no lanes comes back as the same object.
 */
export function withParsedLanes<M extends { automationLanes?: AutomationLane[] }>(map: M): M {
  if (map.automationLanes === undefined) return map;
  const lanes = parseAutomationLanes(map.automationLanes);
  const next = { ...map };
  if (lanes.length > 0) next.automationLanes = lanes;
  else delete next.automationLanes;
  return next;
}

/**
 * Sample a lane at normalised song position `x` (`0..1`).
 *
 * Piecewise-linear between neighbouring points, held flat outside the first
 * and last point, and snapped to `spec.step` for stepped settings. Returns
 * `null` when the lane is disabled or has no drawn points.
 */
export function sampleLane(lane: AutomationLane, x: number): number | null {
  if (!lane.enabled || lane.points.length === 0 || !Number.isFinite(x)) return null;
  const spec = settingSpecOf(lane.key);
  if (!spec) return null;
  const pts = lane.points;
  const t = clamp(x, 0, 1);
  if (pts.length === 1 || t <= pts[0].x) return snapToSpec(pts[0].v, spec);
  const last = pts[pts.length - 1];
  if (t >= last.x) return snapToSpec(last.v, spec);

  let lo = 0;
  let hi = pts.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].x <= t) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const span = b.x - a.x;
  const f = span > 1e-9 ? (t - a.x) / span : 0;
  return snapToSpec(a.v + (b.v - a.v) * f, spec);
}

/** Evaluate every enabled lane at `(positionSec, durationSec)` into a settings patch. */
export function sampleLanesAt(
  lanes: readonly AutomationLane[] | null | undefined,
  positionSec: number,
  durationSec: number | null | undefined,
): Partial<VisualizerSettings> {
  if (!lanes?.length || !durationSec || durationSec <= 0 || !Number.isFinite(positionSec)) return {};
  const x = clamp(positionSec / durationSec, 0, 1);
  const patch: Partial<VisualizerSettings> = {};
  for (const lane of lanes) {
    const v = sampleLane(lane, x);
    if (v !== null) (patch as Record<string, number>)[String(lane.key)] = v;
  }
  return patch;
}

/** True when at least one lane is switched on and carries points to play. */
export const hasActiveAutomation = (lanes: readonly AutomationLane[] | null | undefined): boolean =>
  !!lanes?.some((l) => l.enabled && l.points.length > 0);

/**
 * Draw a freehand stroke segment from `a` to `b`, replacing any existing
 * points strictly inside `[minX, maxX]` so dragging left or right cleanly
 * redraws that stretch of the curve instead of interleaving old spikes.
 */
export function drawLaneSegment(
  lane: AutomationLane,
  a: AutomationPoint,
  b: AutomationPoint,
): AutomationLane {
  const ca = clampLanePoint(lane.key, a);
  const cb = clampLanePoint(lane.key, b);
  if (!ca || !cb) return lane;
  const loX = Math.min(ca.x, cb.x);
  const hiX = Math.max(ca.x, cb.x);
  const kept = lane.points.filter((p) => p.x < loX - AUTOMATION_MIN_GAP_X / 2 || p.x > hiX + AUTOMATION_MIN_GAP_X / 2);
  /*
    Both ends always go in, even when the move is shorter than the merge gap.
    Adding only the far end then lost the near one: the filter above had just
    taken the last move's end (it sits at this move's start), so every short
    move swapped the stroke's last point for its new one, and a slow drag, a
    pixel a move, left a single point where its whole curve had been.
    normalizeLanePoints thins the close points instead (from the start of each
    cluster), and a redraw still wins because these come after `kept`.
  */
  return { ...lane, points: normalizeLanePoints(lane.key, [...kept, ca, cb]) };
}

/** Add a flat lane bound to `key` (no-op if at `MAX_AUTOMATION_LANES` or unknown key). */
export function addAutomationLane(
  lanes: readonly AutomationLane[] | null | undefined,
  key: keyof VisualizerSettings,
  initialValue?: number,
): AutomationLane[] {
  const list = lanes ? [...lanes] : [];
  const spec = settingSpecOf(key);
  if (!spec || list.length >= MAX_AUTOMATION_LANES) return list;
  const existing = list.find((l) => l.key === key);
  if (existing) return list;
  const v = snapToSpec(
    typeof initialValue === 'number' && Number.isFinite(initialValue)
      ? initialValue
      : (spec.min + spec.max) / 2,
    spec,
  );
  list.push({
    id: newLaneId(),
    key: spec.key,
    enabled: true,
    points: [{ x: 0, v }, { x: 1, v }],
  });
  return list;
}

/** Flip or explicitly set a lane's enabled switch. */
export function toggleAutomationLane(
  lanes: readonly AutomationLane[] | null | undefined,
  laneId: string,
  enabled?: boolean,
): AutomationLane[] {
  if (!lanes?.length) return [];
  return lanes.map((l) => (l.id === laneId ? { ...l, enabled: enabled ?? !l.enabled } : l));
}

/** Wipe a lane's drawn points while keeping the binding. */
export function clearAutomationLane(
  lanes: readonly AutomationLane[] | null | undefined,
  laneId: string,
): AutomationLane[] {
  if (!lanes?.length) return [];
  return lanes.map((l) => (l.id === laneId ? { ...l, points: [] } : l));
}

/** Remove a lane from the song map. */
export function removeAutomationLane(
  lanes: readonly AutomationLane[] | null | undefined,
  laneId: string,
): AutomationLane[] {
  if (!lanes?.length) return [];
  return lanes.filter((l) => l.id !== laneId);
}

/** Replace one lane in a list by id. */
export function replaceAutomationLane(
  lanes: readonly AutomationLane[] | null | undefined,
  next: AutomationLane,
): AutomationLane[] {
  if (!lanes?.length) return [next];
  return lanes.map((l) => (l.id === next.id ? next : l));
}

/** Convert a normalised `0..1` vertical fraction (0 = bottom) to a setting value. */
export function valueFromUnit(key: keyof VisualizerSettings, unitY: number): number | null {
  const spec = settingSpecOf(key);
  if (!spec || !Number.isFinite(unitY)) return null;
  return snapToSpec(spec.min + clamp(unitY, 0, 1) * (spec.max - spec.min), spec);
}

/** Convert a setting value to a normalised `0..1` vertical fraction (0 = bottom). */
export function unitFromValue(key: keyof VisualizerSettings, v: number): number {
  const spec = settingSpecOf(key);
  if (!spec || spec.max <= spec.min) return 0;
  return clamp((v - spec.min) / (spec.max - spec.min), 0, 1);
}

/**
 * SVG polyline points string in a `0..100` viewBox (`y = 6..94` with margin
 * so flat min/max curves stay inside the lane border).
 */
export function lanePolylinePoints(lane: AutomationLane): string {
  if (lane.points.length === 0) return '';
  const toY = (v: number) => (94 - unitFromValue(lane.key, v) * 88).toFixed(2);
  const pts = lane.points;
  const out: string[] = [];
  if (pts[0].x > 0) out.push(`0.00,${toY(pts[0].v)}`);
  for (const pt of pts) out.push(`${(pt.x * 100).toFixed(2)},${toY(pt.v)}`);
  const last = pts[pts.length - 1];
  if (last.x < 1) out.push(`100.00,${toY(last.v)}`);
  return out.join(' ');
}

/** Human-readable readout of a lane value matching its step precision. */
export function formatLaneValue(key: keyof VisualizerSettings, v: number): string {
  const spec = settingSpecOf(key);
  if (spec?.step && spec.step >= 1) return String(Math.round(v));
  const range = spec ? spec.max - spec.min : 1;
  return range <= 0.5 ? v.toFixed(3) : v.toFixed(2);
}
