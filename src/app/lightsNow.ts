/**
 * Live Stage Lights (Art-Net out) holder for Settings → Stage and the phone's
 * Wall & Mapping sheet (PLAN 63-1).
 *
 * Why a holder here rather than props through App(), matching `outputsNow.ts`
 * and `addonsNow.ts`: `App.tsx` and `PhoneStage.tsx` sit at their size ceilings
 * (`npm run sizes`) and `useShowFeed`, `useRemote` and `StageSections` all live
 * on separate branches of the tree. `useShowFeed` owns the state and doors;
 * `useRemote` hands incoming `lights-out` server messages here; `LightsOutRow`
 * subscribes via `useLightsOut()`.
 */
import { useSyncExternalStore } from 'react';
import type { RemoteMessage } from '../lib/remoteProtocol';
import type { LightsOutConfig, LightsOutLabel } from '../lib/lightsOut';

export type LightsOutState = Extract<RemoteMessage, { type: 'lights-out' }>;
export type LightsOutPatch = Partial<LightsOutConfig>;
export type LightsOutDoor = (patch: LightsOutPatch) => boolean;
export type LightsLocateDoor = (on?: boolean, groupId?: string | null) => void;

let current: LightsOutLabel | null = null;
const listeners = new Set<() => void>();
let hearFn: ((m: LightsOutState) => void) | null = null;
let configDoor: LightsOutDoor | null = null;
let locateDoor: LightsLocateDoor | null = null;

const notify = () => { for (const fn of listeners) fn(); };

export function publishLightsOut(next: LightsOutLabel | null): void {
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  notify();
}

export function setLightsOutHear(fn: ((m: LightsOutState) => void) | null): void { hearFn = fn; }
export function hearLightsOut(m: LightsOutState): void { hearFn?.(m); }

export function setLightsOutDoors(doors: { configure: LightsOutDoor; locate: LightsLocateDoor } | null): void {
  configDoor = doors?.configure ?? null;
  locateDoor = doors?.locate ?? null;
}

export function configureLightsOut(patch: LightsOutPatch): boolean {
  return configDoor ? configDoor(patch) : false;
}

export function locateLightsOut(on = true, groupId?: string | null): void {
  locateDoor?.(on, groupId ?? null);
}

export const subscribeLightsOut = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

export const readLightsOut = (): LightsOutLabel | null => current;
export const useLightsOut = (): LightsOutLabel | null => useSyncExternalStore(subscribeLightsOut, readLightsOut, readLightsOut);
