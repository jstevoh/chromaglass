/*
  The show's feed out to the show server: the plate's colour for the lighting
  rig (Art-Net), and the colour, the sound and the beat for a VJ app (OSC out,
  PLAN.md 13.5-osc). The colour's half moved here whole from `App()` when OSC
  out arrived, and the rest stands beside it, so the one report the server
  turns into both stays one.
*/
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import type { RemoteMessage } from '../lib/remoteProtocol';
import type { LiquidVisualizerHandle } from '../components/LiquidVisualizer';
import type { AudioData } from '../hooks/useAudioAnalyzer';
import type { TempoSource } from '../lib/tempo';
import { SOUND_OUT, loadOscOut, oscOutTarget, saveOscOut, type OscOutLabel } from '../lib/oscOut';
import {
  LIGHTS_ORDERS, lightsHost, loadLightsOut, saveLightsOut,
  type LightsOrder, type LightsOutConfig, type LightsOutLabel,
} from '../lib/lightsOut';
import { publishOscOut, setOscOutDoor } from './outputsNow';
import { publishLightsOut, setLightsOutDoors, setLightsOutHear, type LightsOutPatch } from './lightsNow';
import { rigFromEcho } from '../lib/lightsRig';
import { addonsRunning, subscribeAddons } from './addonsNow';
import { useDevices } from '../lib/devices';

type OscOutState = Extract<RemoteMessage, { type: 'osc-out' }>;

export interface ShowFeedDeps {
  connected: boolean;
  relaySendRef: RefObject<((m: RemoteMessage) => void) | null>;
  wallRef: RefObject<LiquidVisualizerHandle | null>;
  blackoutRef: RefObject<boolean>;
  /** What the plate hears this frame (App's `hear`). */
  hear: () => AudioData | null;
  tempoRef: RefObject<TempoSource | null>;
  /** Where `useRemote` hands the server's `osc-out` state. */
  oscOutHearRef: { current: ((m: OscOutState) => void) | null };
}

export function useShowFeed({ connected, relaySendRef, wallRef, blackoutRef, hear, tempoRef, oscOutHearRef }: ShowFeedDeps) {
  /*
    The plate's colour, out to the lighting rig.

    The same `layerReport` the bench draws its tabs from, twenty times a second
    to the show server, which turns it into Art-Net (see `server/artnet.js`).
    The par cans wash the room in whatever the dye is doing instead of whatever
    was set before the doors opened.

    Faster than the bench's poll because a light that lags the screen by half a
    second reads as broken, and it costs nothing when nothing is listening: no
    relay, no socket, no send. It carries no React state, so the loop never
    causes a render.

    13.5-osc adds the ear's fast readings and its bands (the same 0..1 numbers
    the patch bay's sources read, not the smoothed bass/mid/treble, by the
    owner's rule that sound patches use fast readings only) and the beat
    clock's tempo. They ride the same report, a few dozen bytes, whether OSC
    out is on or not: the server drops them when it is off, and a second timer
    switched by the server's state would be one more thing to fall out of step.
  */
  const hearRef = useRef(hear);
  hearRef.current = hear;
  // Updated below once `oscOut` and `lightsOut` states are declared; held in a ref so flipping either never resets the 50 ms feed interval.
  const motionWantedRef = useRef(false);
  useEffect(() => {
    if (!connected) return;
    const id = setInterval(() => {
      const layers = wallRef.current?.layerReport?.();
      if (!layers?.length) return;
      // The plate's own brightness, so the room dims when the glass thins
      // rather than sitting at full on an empty plate. Blackout is black.
      const fill = layers.reduce((a, l) => a + l.fill, 0) / layers.length;
      const master = blackoutRef.current ? 0 : Math.min(1, fill * 1.6);
      const f = hearRef.current()?.features;
      const sound = f ? Object.fromEntries(SOUND_OUT.map(k => [k, f[k]])) : undefined;
      // Ask the plate for motion and spatial zones only while somebody listens (PLAN 61a-4, 63-1, 63-4).
      const motion = motionWantedRef.current ? wallRef.current?.motionReport?.() ?? null : null;
      const zones = motionWantedRef.current ? wallRef.current?.zonesReport?.() ?? null : null;
      relaySendRef.current?.({
        type: 'lights', layers: layers.map(l => ({ colour: l.colour, fill: l.fill })), master,
        ...(f ? { sound, bands: f.bands.slice() } : {}),
        bpm: tempoRef.current?.bpm ?? 0,
        ...(motion ? { motion } : {}),
        ...(zones ? { zones } : {}),
      });
    }, 50);
    return () => clearInterval(id);
  }, [connected, wallRef, blackoutRef, relaySendRef, tempoRef]);

  // ── OSC out's switch ────────────────────────────────────────────────
  // Null until a show server says it is there: a page with no server behind
  // it (the website) never hears `osc-out`, so it never offers the switch.
  const [oscOut, setOscOutLabel] = useState<OscOutLabel | null>(null);
  const wantRef = useRef(loadOscOut());
  // -Infinity, not 0: performance.now() starts again at 0 on a reload, and a
  // page that joins inside two seconds would otherwise never ask (as Link's, useRemote).
  const askedRef = useRef(-Infinity);
  oscOutHearRef.current = (m) => {
    const want = wantRef.current;
    setOscOutLabel({ on: m.on, target: m.target ?? want.target, pro: m.pro, says: m.says });
    // The operator wanted it on and the server says it is off: a server just
    // started (the Mac app relaunches it) or this page just connected. Asked
    // at most every two seconds, as Link is (useRemote), so a server that
    // cannot open the socket is not asked on every answer.
    // Switched off on purpose elsewhere (the Mac app's menu, another page):
    // that is the operator's word, and it is remembered here too.
    if (want.on && !m.on && m.stopped) { wantRef.current = { ...want, on: false }; saveOscOut(wantRef.current); return; }
    const at = performance.now();
    if (want.on && !m.on && !m.says.startsWith('off (') && at - askedRef.current > 2000) {
      askedRef.current = at;
      relaySendRef.current?.({ type: 'osc-out-enable', on: true, target: want.target });
    }
  };
  useEffect(() => { if (!connected) setOscOutLabel(null); }, [connected]);
  /** Switch OSC out on or off; a target given moves it, refused unless it is "address:port". */
  const onOscOut = useCallback((on: boolean, target?: string): boolean => {
    const t = target === undefined ? wantRef.current.target : oscOutTarget(target);
    if (!t) return false;
    wantRef.current = { on, target: t };
    saveOscOut(wantRef.current);
    relaySendRef.current?.({ type: 'osc-out-enable', on, target: t });
    setOscOutLabel(o => (o ? { ...o, target: t } : o));
    return true;
  }, [relaySendRef]);

  // ── Stage Lights (Art-Net out, PLAN 63-1) ───────────────────────────
  // Mirrors OSC out: null until a show server sends `lights-out`, so the
  // hosted website never shows a dead UDP switch.
  const [lightsOut, setLightsOutLabel] = useState<LightsOutLabel | null>(null);
  const lightsWantRef = useRef<LightsOutConfig>(loadLightsOut());
  const lightsAskedRef = useRef(-Infinity);
  useEffect(() => {
    setLightsOutHear((m) => {
      const want = lightsWantRef.current;
      const protocol = m.protocol === 'sacn' ? 'sacn' : 'artnet';
      const artSync = typeof m.artSync === 'boolean' ? m.artSync : want.artSync;
      const sacnMulticast = typeof m.sacnMulticast === 'boolean' ? m.sacnMulticast : want.sacnMulticast;
      const order: LightsOrder = (LIGHTS_ORDERS as readonly string[]).includes(m.order) ? (m.order as LightsOrder) : want.order;
      const energy = typeof m.energy === 'number' && Number.isFinite(m.energy) ? m.energy : want.energy;
      const flashLimit = typeof m.flashLimit === 'boolean' ? m.flashLimit : want.flashLimit;
      const fadeMs = typeof m.fadeMs === 'number' && Number.isFinite(m.fadeMs) ? Math.max(0, Math.min(5000, Math.round(m.fadeMs))) : want.fadeMs;
      const rig = rigFromEcho(m.rig, want.rig);
      const nextLabel: LightsOutLabel = {
        on: m.on, protocol, artSync, sacnMulticast, host: m.host, port: m.port, universe: m.universe, count: m.count,
        start: m.start, order, rate: m.rate, ceiling: m.ceiling, energy, flashLimit, fadeMs,
        rig: rig ?? null, locating: m.locating, locatingGroupId: m.locatingGroupId ?? null,
        pro: m.pro, says: m.says,
      };
      setLightsOutLabel(nextLabel);
      if (m.on) {
        const synced: LightsOutConfig = {
          on: true, protocol, artSync, sacnMulticast, host: m.host, universe: m.universe, count: m.count,
          start: m.start, order, ceiling: m.ceiling, energy, flashLimit, fadeMs, rig: rig ?? null,
        };
        lightsWantRef.current = synced;
        saveLightsOut(synced);
        return;
      }
      if (want.on && !m.on && m.stopped) {
        lightsWantRef.current = { ...want, on: false };
        saveLightsOut(lightsWantRef.current);
        return;
      }
      const at = performance.now();
      if (want.on && !m.on && !m.says.startsWith('off (') && at - lightsAskedRef.current > 2000) {
        lightsAskedRef.current = at;
        relaySendRef.current?.({ type: 'lights-out-config', ...want, on: true });
      }
    });
    return () => setLightsOutHear(null);
  }, [relaySendRef]);
  useEffect(() => { if (!connected) setLightsOutLabel(null); }, [connected]);
  const onLightsOut = useCallback((patch: LightsOutPatch): boolean => {
    const prev = lightsWantRef.current;
    const host = patch.host === undefined ? prev.host : lightsHost(patch.host);
    if (!host) return false;
    const next: LightsOutConfig = {
      on: patch.on ?? prev.on,
      protocol: patch.protocol ?? prev.protocol,
      artSync: patch.artSync ?? prev.artSync,
      sacnMulticast: patch.sacnMulticast ?? prev.sacnMulticast,
      host,
      universe: patch.universe === undefined ? prev.universe : Math.max(0, Math.min(63999, Math.round(patch.universe))),
      count: patch.count === undefined ? prev.count : Math.max(1, Math.min(170, Math.round(patch.count))),
      start: patch.start === undefined ? prev.start : Math.max(1, Math.min(512, Math.round(patch.start))),
      order: patch.order && (LIGHTS_ORDERS as readonly string[]).includes(patch.order) ? patch.order : prev.order,
      ceiling: patch.ceiling === undefined ? prev.ceiling : Math.round(Math.max(0, Math.min(1, patch.ceiling)) * 100) / 100,
      energy: patch.energy === undefined ? prev.energy : Math.round(Math.max(0, Math.min(1, patch.energy)) * 100) / 100,
      flashLimit: patch.flashLimit === undefined ? prev.flashLimit : patch.flashLimit,
      fadeMs: patch.fadeMs === undefined ? prev.fadeMs : Math.max(0, Math.min(5000, Math.round(patch.fadeMs))),
      rig: patch.rig === undefined ? prev.rig : patch.rig,
    };
    lightsWantRef.current = next;
    saveLightsOut(next);
    relaySendRef.current?.({ type: 'lights-out-config', ...next });
    setLightsOutLabel((o) => (o ? { ...o, ...next } : o));
    return true;
  }, [relaySendRef]);
  const onLightsLocate = useCallback((on = true, groupId?: string | null) => {
    relaySendRef.current?.({ type: 'lights-out-locate', on, ...(groupId ? { groupId } : {}) });
  }, [relaySendRef]);
  useEffect(() => { publishLightsOut(lightsOut); }, [lightsOut]);
  useEffect(() => {
    setLightsOutDoors({ configure: onLightsOut, locate: onLightsLocate });
    return () => setLightsOutDoors(null);
  }, [onLightsOut, onLightsLocate]);

  /*
    The beat, out at once while OSC out, Stage Lights, an add-on or a gadget is
    listening: the frame the plate presses on its kick, not the next
    twentieth-of-a-second report, which would put a VJ app's strobe or a lamp's
    flash up to 50 ms behind the plate's own beat. One read of a counter a
    frame (`kicks`, the visualizer's own count), and nothing at all while none
    of them listens (PLAN 61a-3, 61a-4, 61c-1, 63-1).
  */
  const addons = useSyncExternalStore(subscribeAddons, addonsRunning) > 0;
  const gadgetConnected = useDevices()?.devices.some((d) => d.connected) ?? false;
  const sending = connected && (addons || gadgetConnected || (!!oscOut?.on && oscOut.pro) || (!!lightsOut?.on && lightsOut.pro));
  motionWantedRef.current = sending;
  useEffect(() => {
    if (!sending) return;
    let last = wallRef.current?.kicks() ?? 0;
    let raf = 0;
    const tick = () => {
      const n = wallRef.current?.kicks() ?? last;
      // A plate restarted counts from zero again: take its count as the new start.
      if (n > last) relaySendRef.current?.({ type: 'beat' });
      last = n;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sending, wallRef, relaySendRef]);

  // The owner's assistant reads the switch and flips it through the same door as the row (PLAN 44k-14, app/outputsNow.ts).
  useEffect(() => { publishOscOut(oscOut); }, [oscOut]);
  useEffect(() => { setOscOutDoor(onOscOut); return () => setOscOutDoor(null); }, [onOscOut]);

  return { oscOut, onOscOut };
}
