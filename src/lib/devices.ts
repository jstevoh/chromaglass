import { useSyncExternalStore } from 'react';
import type { Gadget, GadgetAsk, GadgetMode, RemoteMessage } from './remoteProtocol';

/**
 * The outside gadgets on the show server, as the relay last said (PLAN 61a-2,
 * 61a-6, docs/link.md "Inside the laptop").
 *
 * The show server owns the switch, the pending pairing asks and the paired
 * gadgets (never handing a key to the page). The laptop's page holds only the
 * relay's latest `device-list` snapshot and sends commands back through the
 * relay socket, matching `src/lib/guests.ts` so `App.tsx`, `Desk.tsx`,
 * `DeskPanels.tsx`, `DeskHeader.tsx` and `PhoneStage.tsx` do not need new
 * props threaded through them.
 *
 * Only the laptop's own page (the desk and the phone layout of this app) calls
 * this module. The phone remote (`?remote`, `RemoteControl.tsx`) never imports
 * it and never receives `device-list`: the relay refuses gadget commands from
 * phones because a phone is lent and pairing hands out keys.
 */

export interface DevicesState {
  on: boolean;
  asks: GadgetAsk[];
  devices: Gadget[];
}

export interface DevicesControl extends DevicesState {
  setOn: (on: boolean) => void;
  allow: (id: string, mode: GadgetMode) => void;
  refuse: (id: string) => void;
  setMode: (id: string, mode: GadgetMode) => void;
  forget: (id: string) => void;
}

type Send = (message: RemoteMessage) => void;

/**
 * Which modes the performer may offer a gadget that asked to join.
 * A gadget that asked only to listen is offered Listen alone; one that asked
 * to play may be let in to listen or to play.
 */
export function allowedModesFor(wants: GadgetMode): readonly GadgetMode[] {
  return wants === 'play' ? ['listen', 'play'] : ['listen'];
}

/**
 * The laptop's five gadget messages as callbacks, separated from the hook and
 * UI (just like `tvAtHome` in CastNetworkItems.tsx) so checks can hold the
 * exact wire message each button press sends.
 */
export function devicesControl(state: DevicesState, send: Send): DevicesControl {
  return {
    on: state.on,
    asks: state.asks,
    devices: state.devices,
    setOn: (on) => send({ type: 'devices-on', on }),
    allow: (id, mode) => send({ type: 'device-allow', id, mode }),
    refuse: (id) => send({ type: 'device-refuse', id }),
    setMode: (id, mode) => send({ type: 'device-mode', id, mode }),
    forget: (id) => send({ type: 'device-forget', id }),
  };
}

let state: DevicesState | null = null;
let door: Send | null = null;
let touch = false;
const listeners = new Set<() => void>();
const touchListeners = new Set<() => void>();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};
const read = () => state;
const subscribeTouch = (fn: () => void) => {
  touchListeners.add(fn);
  return () => { touchListeners.delete(fn); };
};
const readTouch = () => touch;

/** Called by `app/useRemote.ts` so `GadgetAsks` knows whether the phone layout is active without adding props to `App.tsx`. */
export function setDevicesTouch(next: boolean): void {
  if (touch === next) return;
  touch = next;
  for (const fn of touchListeners) fn();
}

export function useDevicesTouch(): boolean {
  return useSyncExternalStore(subscribeTouch, readTouch, readTouch);
}

/** Called by `app/useRemote.ts` on `device-list`, and with `null` when the link drops. */
export function putDevices(next: DevicesState | null, send?: Send): void {
  if (!next && !state) return;
  state = next;
  door = next ? send ?? door : null;
  for (const fn of listeners) fn();
}

export function useDevices(): DevicesState | null {
  return useSyncExternalStore(subscribe, read, read);
}

/** Send one gadget command to the relay while connected. */
export function sendDeviceMessage(message: RemoteMessage): void {
  door?.(message);
}
