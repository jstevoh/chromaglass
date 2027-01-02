/**
 * Small-club Venue Rig patch model, templates, and `.chromaglass-rig.json`
 * reader/writer (PLAN 63-3).
 *
 * Venue patches describe the house DMX rig of a specific room (channels, roles,
 * pan/tilt safe bounds, hazer holds) and live separately from ChromaGlass looks
 * so a projectionist can walk into a 50–300 cap club, click together the room's
 * fixtures in ten minutes, flash Locate per group, and save the venue to
 * `<venue>.chromaglass-rig.json` for next time.
 *
 * Pure TypeScript with zero `server/` imports (`server/lightsEngine.js` reads
 * the exact same plain JSON shape).
 */

import { NAME_MOST, idIn, openFile, within, words } from './strangerFile.ts';
import { LIGHTS_ZONES, type LightsZone } from './plateZones.ts';

export const RIG_FILE_EXT = '.chromaglass-rig.json';
export const RIG_FORMAT = 'chromaglass-rig';
export const RIG_VERSION = 1;
export const RIG_MAX_GROUPS = 64;
export const RIG_DEFAULT_ENERGY = 0.5;
export const RIG_DEFAULT_CEILING = 0.75;

export const LIGHTS_ROLES = ['wash', 'accent', 'bar', 'mover', 'hold'] as const;
export type LightsRole = (typeof LIGHTS_ROLES)[number];

export const LIGHTS_SLOTS = [
  'd', 'r', 'g', 'b', 'w', 'a', 'uv', 'c', 'm', 'y',
  'pan', 'panFine', 'tilt', 'tiltFine',
  'zoom', 'shutter', 'fixed', 'skip',
] as const;
export type LightsSlot = (typeof LIGHTS_SLOTS)[number];

export const ACCENT_TRIGGERS = ['any', 'beat', 'kick', 'snare'] as const;
export type AccentTrigger = (typeof ACCENT_TRIGGERS)[number];

export const DIMMER_CURVES = ['linear', 'square'] as const;
export type DimmerCurve = (typeof DIMMER_CURVES)[number];

/** One patched group of identical DMX fixtures sharing a role and channel layout. */
export interface RigFixtureGroup {
  id: string;
  name: string;
  role: LightsRole;
  universe: number;
  start: number;
  count: number;
  /** Number of RGB(W) pixels per fixture for `bar` groups (default 1). */
  cells?: number;
  /** Ordered channel slots (supports `fixed:<0..255>` inline constants). */
  slots: string[];
  stride: number;
  ceiling?: number;
  shutterOpen?: number;
  /** Steady 0..1 level for `hold` fixtures (starts at 0 so hazers never fire unasked) that survives blackout. */
  hold?: number;
  panBounds?: [number, number];
  tiltBounds?: [number, number];
  mirrorPair?: boolean;
  invertPan?: boolean;
  invertTilt?: boolean;
  trigger?: AccentTrigger;
  /** Spatial plate zone for this group (`auto`, `left`, `centre`, `right`, `top`, `bottom`, `edge`, `edge-left`, `edge-right`). */
  zone?: LightsZone;
  /** Per-group intensity curve: `linear` (default) or `square` (smooth low-end dimming for 8-bit LED pars). */
  dimmerCurve?: DimmerCurve;
  /** Warm (-1, ~2700K) to cool (+1, ~6500K) colour-temperature trim to match cheap LEDs to the projector lamp. */
  whiteBalance?: number;
}

/** One group that does not fit completely in channels 1–512, as echoed by the show server (PLAN 63-rev-past512). */
export interface RigGroupOverflow {
  id: string;
  fits: number;
  count: number;
}

/** Portable venue rig description shared with `server/lightsEngine.js`. */
export interface VenueRig {
  name?: string;
  ceiling: number;
  energy: number;
  flashLimit: boolean;
  vivid?: boolean;
  fixtures: RigFixtureGroup[];
  /** Groups past channel 512 reported by the show server echo; omitted on normalize and save. */
  overflow?: RigGroupOverflow[];
}

export interface VenueRigFile {
  format: typeof RIG_FORMAT;
  version: typeof RIG_VERSION;
  rig: VenueRig;
}

export interface RigTemplate {
  id: string;
  label: string;
  shortLabel: string;
  group: Omit<RigFixtureGroup, 'id' | 'start'>;
}

/** One-click small-club templates for ten-minute load-ins (PLAN 63-3). */
export const RIG_TEMPLATES: readonly RigTemplate[] = [
  {
    id: 'rgb-par',
    label: 'RGB Pars (3ch)',
    shortLabel: 'RGB Par',
    group: { name: 'RGB Pars', role: 'wash', universe: 0, count: 4, slots: ['r', 'g', 'b'], stride: 3 },
  },
  {
    id: 'rgbw-par',
    label: 'RGBW Pars (4ch)',
    shortLabel: 'RGBW Par',
    group: { name: 'RGBW Pars', role: 'wash', universe: 0, count: 6, slots: ['r', 'g', 'b', 'w'], stride: 4 },
  },
  {
    id: 'rgbawuv-par',
    label: 'RGBAW-UV Pars (6ch)',
    shortLabel: 'RGBAW-UV',
    group: { name: 'RGBAW-UV Pars', role: 'wash', universe: 0, count: 4, slots: ['r', 'g', 'b', 'w', 'a', 'uv'], stride: 6 },
  },
  {
    id: 'pixel-bar',
    label: 'LED Pixel Bar (6-cell RGBW)',
    shortLabel: 'Pixel Bar',
    group: { name: 'Flanking LED Strips', role: 'bar', universe: 0, count: 2, cells: 6, slots: ['r', 'g', 'b', 'w'], stride: 24 },
  },
  {
    id: 'mover-11ch',
    label: '11ch Moving Head (RGBW)',
    shortLabel: '11ch Mover',
    group: {
      name: 'Moving Heads',
      role: 'mover',
      universe: 0,
      count: 4,
      slots: ['pan', 'panFine', 'tilt', 'tiltFine', 'd', 'shutter', 'r', 'g', 'b', 'w', 'zoom'],
      stride: 11,
      panBounds: [0.25, 0.75],
      tiltBounds: [0.2, 0.65],
      mirrorPair: true,
      shutterOpen: 255,
    },
  },
  {
    id: 'mover-12ch-cmy',
    label: '12ch Moving Head (CMY)',
    shortLabel: '12ch CMY',
    group: {
      name: 'CMY Moving Heads',
      role: 'mover',
      universe: 0,
      count: 4,
      slots: ['pan', 'panFine', 'tilt', 'tiltFine', 'd', 'shutter', 'c', 'm', 'y', 'zoom', 'skip', 'skip'],
      stride: 12,
      panBounds: [0.25, 0.75],
      tiltBounds: [0.2, 0.65],
      mirrorPair: true,
      shutterOpen: 255,
    },
  },
  {
    id: 'blinder-1ch',
    label: '1ch Blinders',
    shortLabel: 'Blinder',
    group: { name: 'Blinders', role: 'accent', universe: 0, count: 2, slots: ['d'], stride: 1, trigger: 'any' },
  },
  {
    id: 'hazer-hold',
    label: 'Hazer Hold',
    shortLabel: 'Hazer',
    // Start at 0 so placing a hazer never pumps unasked or holds haze through a blackout;
    // the operator raises the hold level by hand (PLAN 63-rev-holdzero).
    group: { name: 'Hazer', role: 'hold', universe: 0, count: 1, slots: ['d', 'd'], stride: 2, hold: 0 },
  },
];

/** Capture 2026 Student Edition small-club reference rig (Universe 0, Ch 1–120). */
export const CAPTURE_CLUB_RIG: VenueRig = {
  name: 'Capture 2026 Club Rig',
  ceiling: RIG_DEFAULT_CEILING,
  energy: RIG_DEFAULT_ENERGY,
  flashLimit: true,
  vivid: true,
  fixtures: [
    { id: 'wash-1', name: 'Wash Pars', role: 'wash', universe: 0, start: 1, count: 6, slots: ['r', 'g', 'b', 'w'], stride: 4 },
    { id: 'bar-1', name: 'Flanking LED Strips', role: 'bar', universe: 0, start: 25, count: 2, cells: 6, slots: ['r', 'g', 'b', 'w'], stride: 24 },
    {
      id: 'mover-1',
      name: 'Upstage Moving Heads',
      role: 'mover',
      universe: 0,
      start: 73,
      count: 4,
      slots: ['pan', 'panFine', 'tilt', 'tiltFine', 'd', 'shutter', 'r', 'g', 'b', 'w', 'zoom'],
      stride: 11,
      panBounds: [0.25, 0.75],
      tiltBounds: [0.2, 0.65],
      mirrorPair: true,
      shutterOpen: 255,
    },
    { id: 'accent-1', name: 'Blinders', role: 'accent', universe: 0, start: 117, count: 2, slots: ['d'], stride: 1, trigger: 'any' },
    { id: 'hold-1', name: 'Smoke Box Hazer', role: 'hold', universe: 0, start: 119, count: 1, slots: ['d', 'd'], stride: 2, hold: 0 },
  ],
};

const ROLE_SET = new Set<string>(LIGHTS_ROLES);
const SLOT_SET = new Set<string>(LIGHTS_SLOTS);
const TRIGGER_SET = new Set<string>(ACCENT_TRIGGERS);
const ZONE_SET = new Set<string>(LIGHTS_ZONES);

const clampInt = (v: unknown, fallback: number, lo: number, hi: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : fallback;
};

const clampUnit = (v: unknown, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.round(Math.max(0, Math.min(1, n)) * 100) / 100 : fallback;
};

function cleanSlotToken(raw: unknown): string {
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const token = typeof o.kind === 'string' ? o.kind : typeof o.slot === 'string' ? o.slot : '';
    if (token === 'fixed') return `fixed:${clampInt(o.value, 0, 0, 255)}`;
    return SLOT_SET.has(token) ? token : 'skip';
  }
  const s = String(raw ?? '').trim();
  if (s.startsWith('fixed:')) return `fixed:${clampInt(Number(s.slice(6)), 0, 0, 255)}`;
  return SLOT_SET.has(s) ? s : 'skip';
}

/** Parse a comma- or space-separated slot list typed in the patch editor. */
export function parseSlotList(text: string): string[] {
  const parts = text.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return ['r', 'g', 'b', 'w'];
  return parts.slice(0, 64).map(cleanSlotToken);
}

/** Format a group's slots for inline editing. */
export function formatSlotList(slots: readonly string[]): string {
  return slots.join(', ');
}

function cleanBounds(raw: unknown, fallback: [number, number]): [number, number] {
  if (!Array.isArray(raw) || raw.length < 2) return fallback;
  const a = clampUnit(raw[0], fallback[0]);
  const b = clampUnit(raw[1], fallback[1]);
  return a <= b ? [a, b] : [b, a];
}

/** Normalize one fixture group into a safe, bounded patch record. */
export function normalizeRigGroup(raw: unknown, index = 0): RigFixtureGroup | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const role: LightsRole = typeof o.role === 'string' && ROLE_SET.has(o.role) ? (o.role as LightsRole) : 'wash';
  const rawSlots = Array.isArray(o.slots) && o.slots.length > 0 ? o.slots : ['r', 'g', 'b', 'w'];
  const slots = rawSlots.slice(0, 64).map(cleanSlotToken);
  const cells = role === 'bar' ? clampInt(o.cells, 1, 1, 170) : 1;
  const minStride = slots.length * cells;
  const stride = clampInt(o.stride, minStride, minStride, 512);
  const group: RigFixtureGroup = {
    id: idIn(o.id) ?? `${role}-${index + 1}`,
    name: words(o.name, NAME_MOST) ?? `${role[0].toUpperCase()}${role.slice(1)} ${index + 1}`,
    role,
    universe: clampInt(o.universe, 0, 0, 32767),
    start: clampInt(o.start, 1, 1, 512),
    count: clampInt(o.count, 1, 1, 170),
    slots,
    stride,
  };
  if (role === 'bar') group.cells = cells;
  if (o.ceiling !== undefined) group.ceiling = clampUnit(o.ceiling, 1);
  if (o.shutterOpen !== undefined) group.shutterOpen = clampInt(o.shutterOpen, 255, 0, 255);
  // Default missing or unreadable hold levels to 0 so hazers never fire unasked,
  // while keeping any level written in a saved rig file as written (PLAN 63-rev-holdzero).
  if (role === 'hold' || o.hold !== undefined) group.hold = clampUnit(o.hold, 0);
  if (role === 'mover') {
    group.panBounds = cleanBounds(o.panBounds, [0.25, 0.75]);
    group.tiltBounds = cleanBounds(o.tiltBounds, [0.2, 0.65]);
    group.mirrorPair = Boolean(o.mirrorPair);
    if (o.invertPan) group.invertPan = true;
    if (o.invertTilt) group.invertTilt = true;
  }
  if (role === 'accent') {
    group.trigger = typeof o.trigger === 'string' && TRIGGER_SET.has(o.trigger) ? (o.trigger as AccentTrigger) : 'any';
  }
  if (typeof o.zone === 'string' && ZONE_SET.has(o.zone) && o.zone !== 'auto') {
    group.zone = o.zone as LightsZone;
  }
  if (o.dimmerCurve === 'square') {
    group.dimmerCurve = 'square';
  }
  if (typeof o.whiteBalance === 'number' && Number.isFinite(o.whiteBalance)) {
    const wb = Math.round(Math.max(-1, Math.min(1, o.whiteBalance)) * 100) / 100;
    if (wb !== 0) group.whiteBalance = wb;
  }
  return group;
}

/** Normalize a venue rig description; always returns a bounded VenueRig. */
export function normalizeVenueRig(raw: unknown): VenueRig {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const list = Array.isArray(o.fixtures) ? o.fixtures.slice(0, RIG_MAX_GROUPS) : [];
  const fixtures: RigFixtureGroup[] = [];
  const usedIds = new Set<string>();
  for (let i = 0; i < list.length; i++) {
    const g = normalizeRigGroup(list[i], i);
    if (!g) continue;
    let id = g.id;
    let n = 2;
    while (usedIds.has(id)) { id = `${g.id}-${n++}`; }
    usedIds.add(id);
    fixtures.push({ ...g, id });
  }
  const name = words(o.name, NAME_MOST);
  return {
    ...(name ? { name } : {}),
    ceiling: clampUnit(o.ceiling, RIG_DEFAULT_CEILING),
    energy: clampUnit(o.energy, RIG_DEFAULT_ENERGY),
    flashLimit: o.flashLimit !== false,
    vivid: o.vivid !== false,
    fixtures,
  };
}

function cleanOverflow(raw: unknown): RigGroupOverflow[] {
  if (!Array.isArray(raw)) return [];
  const out: RigGroupOverflow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const o = item as Record<string, unknown>;
    const id = idIn(o.id);
    if (!id) continue;
    const fits = typeof o.fits === 'number' && Number.isFinite(o.fits) ? Math.floor(o.fits) : NaN;
    const count = typeof o.count === 'number' && Number.isFinite(o.count) ? Math.floor(o.count) : NaN;
    if (!Number.isFinite(fits) || !Number.isFinite(count) || fits < 0 || count < 1 || fits >= count) continue;
    out.push({ id, fits, count });
  }
  return out;
}

/**
 * The rig the show server says is in force, as this side keeps rigs.
 *
 * The server answers every change with the rig as its engine holds it, and the engine's
 * groups are not the editor's: a slot there is `{ kind: 'r', value: 0 }`, here it is `'r'`.
 * The answer used to be stored as it came (review 2026-12-27, B12), so the patch editor
 * joined objects into its slots box, read "[object Object], [object Object]" back as six
 * unknown tokens on the next keystroke, and sent the group to the server as six skipped
 * channels: a group edited once went dark, and the saved rig went with it. Through this the
 * answer is a `VenueRig` again, slots as words. `undefined` (an older server that does not
 * say) keeps what was wanted; `null` is the server saying no rig.
 */
export function rigFromEcho(echo: unknown, wanted: VenueRig | null): VenueRig | null {
  if (echo === undefined) return wanted;
  if (!echo || typeof echo !== 'object' || !Array.isArray((echo as { fixtures?: unknown }).fixtures)) return null;
  const rig = normalizeVenueRig(echo);
  const overflow = cleanOverflow((echo as { overflow?: unknown }).overflow);
  return overflow.length ? { ...rig, overflow } : rig;
}

/** Find the next free 1-based DMX channel on `universe` after existing groups. */
export function nextFreeChannel(fixtures: readonly RigFixtureGroup[], universe = 0): number {
  let maxEnd = 0;
  for (const g of fixtures) {
    if (g.universe !== universe) continue;
    const end = g.start + g.count * g.stride - 1;
    if (end > maxEnd) maxEnd = end;
  }
  return Math.max(1, Math.min(512, maxEnd + 1));
}

/** Instantiate a small-club template onto a rig with an unused id and free DMX start address. */
export function groupFromTemplate(template: RigTemplate, existing: readonly RigFixtureGroup[], universe = 0): RigFixtureGroup {
  const used = new Set(existing.map((g) => g.id));
  let idx = existing.filter((g) => g.role === template.group.role).length + 1;
  let id = `${template.group.role}-${idx}`;
  while (used.has(id)) id = `${template.group.role}-${++idx}`;
  return {
    ...template.group,
    id,
    universe,
    start: nextFreeChannel(existing, universe),
    slots: [...template.group.slots],
    ...(template.group.panBounds ? { panBounds: [...template.group.panBounds] as [number, number] } : {}),
    ...(template.group.tiltBounds ? { tiltBounds: [...template.group.tiltBounds] as [number, number] } : {}),
  };
}

/** Total DMX fixture count across all groups in a rig. */
export function rigFixtureTotal(rig: VenueRig): number {
  return rig.fixtures.reduce((sum, g) => sum + g.count, 0);
}

/** Serialize a venue rig to pretty `.chromaglass-rig.json` text. */
export function serializeRigFile(rig: VenueRig): string {
  const file: VenueRigFile = {
    format: RIG_FORMAT,
    version: RIG_VERSION,
    rig: normalizeVenueRig(rig),
  };
  return JSON.stringify(file, null, 2);
}

/** Parse and validate an untrusted `.chromaglass-rig.json` file (PLAN 61b-1, 63-3). */
export function parseRigFile(text: string): VenueRig {
  const raw = openFile(text, () => 'That is not a JSON file.');
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('That is not a ChromaGlass venue rig file.');
  }
  const o = raw as Record<string, unknown>;
  // Accept wrapped `{ format: 'chromaglass-rig', version: 1, rig }` or a raw `{ fixtures: [...] }` rig object.
  let rigRaw: unknown;
  if ('format' in o) {
    if (o.format !== RIG_FORMAT) throw new Error('That is not a ChromaGlass venue rig file.');
    if (o.version !== undefined && within(o.version, 1, 99) === undefined) {
      throw new Error('That venue rig file version is not recognised.');
    }
    rigRaw = o.rig;
  } else if (Array.isArray(o.fixtures)) {
    rigRaw = o;
  } else {
    throw new Error('That is not a ChromaGlass venue rig file.');
  }
  if (!rigRaw || typeof rigRaw !== 'object' || !Array.isArray((rigRaw as { fixtures?: unknown }).fixtures)) {
    throw new Error('The venue rig file has no fixture groups.');
  }
  const rawList = (rigRaw as { fixtures: unknown[] }).fixtures;
  if (rawList.length > RIG_MAX_GROUPS) {
    throw new Error(`That rig file has ${rawList.length} groups, and ChromaGlass takes ${RIG_MAX_GROUPS} at most.`);
  }
  return normalizeVenueRig(rigRaw);
}
