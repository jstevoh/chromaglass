/**
 * Stage Lights (Art-Net out, PLAN 63-1): the page's half of the live lighting
 * switch under Settings → Stage and on the phone's Wall & Mapping sheet.
 *
 * The UDP socket and DMX frame loop live in `server/artnet.js` (`createLightsOut`)
 * because a browser page cannot open a UDP socket, and `src/` never imports
 * `server/` (server/README.md). This file holds the shared types, host rule,
 * status line and localStorage persistence so Settings and the phone share one
 * source of truth.
 */

import {
  RIG_DEFAULT_CEILING, RIG_DEFAULT_ENERGY, normalizeVenueRig, rigFixtureTotal,
  type VenueRig,
} from './lightsRig.ts';

export const LIGHTS_ORDERS = ['rgb', 'grb', 'brg', 'rgbw', 'drgb', 'drgbw'] as const;
export type LightsOrder = (typeof LIGHTS_ORDERS)[number];

export const LIGHTS_PROTOCOLS = ['artnet', 'sacn'] as const;
export type LightsProtocol = (typeof LIGHTS_PROTOCOLS)[number];

/** Preset blackout / Rig Ceiling fade durations in milliseconds (0 = instant cut). */
export const LIGHTS_FADE_PRESETS = [0, 300, 800, 1500] as const;

/** Compute the standard ANSI E1.31 sACN multicast IPv4 address for a universe (`1..63999`). */
export function sacnMulticastHost(universe: number): string {
  const u = Math.max(1, Math.min(63999, Math.round(Number.isFinite(universe) && universe > 0 ? universe : 1)));
  return `239.255.${(u >> 8) & 0xff}.${u & 0xff}`;
}

export interface LightsOutConfig {
  on: boolean;
  /** Output protocol: Art-Net (UDP 6454) or ANSI E1.31 sACN (UDP 5568) (PLAN 63-5). */
  protocol: LightsProtocol;
  /** Emit Art-Net ArtSync after multi-fixture / multi-universe frames to prevent pixel-bar tearing. */
  artSync: boolean;
  /** When protocol is `sacn`, route each universe to `239.255.hi.lo` multicast instead of unicast `host`. */
  sacnMulticast: boolean;
  host: string;
  universe: number;
  count: number;
  start: number;
  order: LightsOrder;
  /** 0..1 global room cap so house lights enhance the plate instead of washing out the projector. */
  ceiling: number;
  /** 0..1 audio/motion reactivity for multi-fixture rigs (0 = calm wash, 1 = full accents & sweeps). */
  energy: number;
  /** Cap accent flashes room-wide at ≤ 3 Hz (WCAG / ChromaGlass Flash Limit). */
  flashLimit: boolean;
  /** Optional smooth fade duration in ms for blackout and Rig Ceiling transitions (0 = instant, `hold` unaffected). */
  fadeMs: number;
  /** Optional multi-fixture venue rig patch (PLAN 63-3); null uses the simple wash patch above. */
  rig: VenueRig | null;
}

export interface LightsOutLabel extends LightsOutConfig {
  port: number;
  rate: number;
  locating: boolean;
  locatingGroupId: string | null;
  /** False while the server holds Art-Net packets for want of a Pro licence. */
  pro: boolean;
  says: string;
}

export const LIGHTS_OUT_DEFAULT: LightsOutConfig = {
  on: false,
  protocol: 'artnet',
  artSync: true,
  sacnMulticast: false,
  host: '127.0.0.1',
  universe: 0,
  count: 4,
  start: 1,
  order: 'rgbw',
  ceiling: RIG_DEFAULT_CEILING,
  energy: RIG_DEFAULT_ENERGY,
  flashLimit: true,
  fadeMs: 0,
  rig: null,
};

/**
 * Validate an Art-Net destination host: IPv4 unicast or broadcast (e.g.
 * `2.0.0.20`, `192.168.1.255`) or `localhost` (normalised to `127.0.0.1`).
 * Hostnames are refused rather than looked up so a club without DNS never
 * stalls the UDP feed.
 */
export function lightsHost(text: string): string | null {
  const m = /^\s*(localhost|\d{1,3}(?:\.\d{1,3}){3})\s*$/.exec(text);
  if (!m) return null;
  const host = m[1] === 'localhost' ? '127.0.0.1' : m[1];
  return host.split('.').some((o) => Number(o) > 255) ? null : host;
}

const clampInt = (v: unknown, fallback: number, lo: number, hi: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : fallback;
};

const clampUnit = (v: unknown, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.round(Math.max(0, Math.min(1, n)) * 100) / 100 : fallback;
};

/** Status line beside the Stage Lights switch. */
export function lightsOutLine(o: LightsOutLabel): string {
  const protoLabel = o.protocol === 'sacn' ? 'sACN' : 'Art-Net';
  const dest = o.protocol === 'sacn' && o.sacnMulticast ? `${sacnMulticastHost(o.universe)} (multicast)` : o.host;
  const univLabel = o.protocol === 'sacn' ? Math.max(1, o.universe || 1) : o.universe;
  if (!o.on) return o.says.startsWith('off (') ? `Stopped: ${o.says.slice(5, -1)}` : `Off. Sends ${protoLabel} to ${dest} (universe ${univLabel}) when on.`;
  if (!o.pro) return 'Needs a Pro licence: nothing is sent until one is in.';
  if (o.locating) {
    if (o.locatingGroupId && o.rig) {
      const g = o.rig.fixtures.find((x) => x.id === o.locatingGroupId);
      if (g) return `Locating: 50% white on ${g.name} (ch ${g.start}, univ ${g.universe}) → ${dest}`;
    }
    if (o.rig && o.rig.fixtures.length > 0) {
      return `Locating: 50% white on ${o.rig.fixtures.length} groups → ${dest}`;
    }
    return `Locating: 50% white on ${o.count} × ${o.order.toUpperCase()} from ch ${o.start} → ${dest}`;
  }
  if (o.rig && o.rig.fixtures.length > 0) {
    const total = rigFixtureTotal(o.rig);
    const title = o.rig.name ? `${o.rig.name}: ` : '';
    const syncTag = o.protocol === 'artnet' && o.artSync ? ', ArtSync' : '';
    return `Sending ${protoLabel} · ${title}${o.rig.fixtures.length} groups (${total} fixtures, cap ${Math.round(o.ceiling * 100)}%, energy ${Math.round(o.energy * 100)}%${syncTag}) → ${dest}`;
  }
  return `Sending ${protoLabel} · ${o.count} × ${o.order.toUpperCase()} (ch ${o.start}, cap ${Math.round(o.ceiling * 100)}%) → ${dest} univ ${univLabel}`;
}

const KEY = 'chromaglass.lightsOut';

/** Remembered on this machine (venue node IP & patch live with the machine, not inside looks). */
export function loadLightsOut(): LightsOutConfig {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Record<keyof LightsOutConfig, unknown>> | null;
    if (!v || typeof v !== 'object') return { ...LIGHTS_OUT_DEFAULT };
    const host = typeof v.host === 'string' ? lightsHost(v.host) : null;
    const protocol: LightsProtocol = v.protocol === 'sacn' ? 'sacn' : 'artnet';
    const order = typeof v.order === 'string' && (LIGHTS_ORDERS as readonly string[]).includes(v.order)
      ? (v.order as LightsOrder)
      : LIGHTS_OUT_DEFAULT.order;
    const rig = v.rig && typeof v.rig === 'object' && Array.isArray((v.rig as { fixtures?: unknown }).fixtures)
      ? normalizeVenueRig(v.rig)
      : null;
    return {
      on: v.on === true,
      protocol,
      artSync: v.artSync !== false,
      sacnMulticast: v.sacnMulticast === true,
      host: host ?? LIGHTS_OUT_DEFAULT.host,
      universe: clampInt(v.universe, LIGHTS_OUT_DEFAULT.universe, 0, 63999),
      count: clampInt(v.count, LIGHTS_OUT_DEFAULT.count, 1, 170),
      start: clampInt(v.start, LIGHTS_OUT_DEFAULT.start, 1, 512),
      order,
      ceiling: clampUnit(v.ceiling, LIGHTS_OUT_DEFAULT.ceiling),
      energy: clampUnit(v.energy, LIGHTS_OUT_DEFAULT.energy),
      flashLimit: v.flashLimit !== false,
      fadeMs: clampInt(v.fadeMs, LIGHTS_OUT_DEFAULT.fadeMs, 0, 5000),
      rig,
    };
  } catch {
    return { ...LIGHTS_OUT_DEFAULT };
  }
}

export function saveLightsOut(v: LightsOutConfig): void {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* a private window: not remembered */ }
}
