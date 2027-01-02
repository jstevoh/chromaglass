/**
 * Fixture Library: built-in small-club presets plus GDTF (`.gdtf` / `description.xml`)
 * and Open Fixture Library (OFL `.json`) importers (PLAN 63-6).
 *
 * Pure TypeScript with zero third-party dependencies: runs identically in the
 * browser (Settings → Stage → Wall → Venue Rig) and in Node 22 tests.
 * Untrusted files are size-bounded (≤ 8 MB compressed, ≤ 4 MB XML/JSON) and
 * mapped strictly onto our bounded `RigFixtureGroup` slot vocabulary so no
 * foreign fixture definition can corrupt a DMX universe.
 */

import { NAME_MOST, words } from './strangerFile.ts';
import type { LightsRole, RigFixtureGroup } from './lightsRig.ts';

export const FIXTURE_FILE_ACCEPT = '.gdtf,.xml,.json';
const MAX_ARCHIVE_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_BYTES = 4 * 1024 * 1024;

export interface ParsedFixtureMode {
  name: string;
  channelCount: number;
  group: Omit<RigFixtureGroup, 'id' | 'start'>;
}

export interface ParsedFixtureProfile {
  name: string;
  manufacturer: string;
  source: 'preset' | 'gdtf' | 'ofl';
  modes: ParsedFixtureMode[];
}

export interface ClubFixturePreset {
  id: string;
  manufacturer: string;
  model: string;
  modeName: string;
  group: Omit<RigFixtureGroup, 'id' | 'start'>;
}

/**
 * Curated popular small-club fixture presets (50–300 cap rooms) ready for
 * one-click patching without searching for a manual or GDTF file (PLAN 63-6).
 */
export const CLUB_FIXTURE_PRESETS: readonly ClubFixturePreset[] = [
  {
    id: 'chauvet-slimpar-pro-h',
    manufacturer: 'Chauvet DJ',
    model: 'SlimPAR Pro H USB',
    modeName: '6ch RGBAW+UV',
    group: { name: 'SlimPAR Pro H', role: 'wash', universe: 0, count: 4, slots: ['r', 'g', 'b', 'a', 'w', 'uv'], stride: 6 },
  },
  {
    id: 'chauvet-freedom-par-hex4',
    manufacturer: 'Chauvet DJ',
    model: 'Freedom Par Hex-4',
    modeName: '6ch RGBAW+UV',
    group: { name: 'Freedom Par Hex-4', role: 'wash', universe: 0, count: 4, slots: ['r', 'g', 'b', 'a', 'w', 'uv'], stride: 6 },
  },
  {
    id: 'adj-mega-hex-par',
    manufacturer: 'ADJ',
    model: 'Mega Hex Par',
    modeName: '6ch RGBAW+UV',
    group: { name: 'ADJ Mega Hex Par', role: 'wash', universe: 0, count: 4, slots: ['r', 'g', 'b', 'w', 'a', 'uv'], stride: 6 },
  },
  {
    id: 'elation-sixpar-200',
    manufacturer: 'Elation',
    model: 'SixPar 200',
    modeName: '6ch RGBAW+UV',
    group: { name: 'Elation SixPar 200', role: 'wash', universe: 0, count: 4, slots: ['r', 'g', 'b', 'w', 'a', 'uv'], stride: 6 },
  },
  {
    id: 'chauvet-colorband-pix',
    manufacturer: 'Chauvet DJ',
    model: 'COLORband PiX',
    modeName: '36ch (12-cell RGB)',
    group: { name: 'COLORband PiX', role: 'bar', universe: 0, count: 2, cells: 12, slots: ['r', 'g', 'b'], stride: 36 },
  },
  {
    id: 'chauvet-intimidator-260',
    manufacturer: 'Chauvet DJ',
    model: 'Intimidator Spot 260',
    modeName: '14ch',
    group: {
      name: 'Intimidator Spot 260', role: 'mover', universe: 0, count: 2,
      slots: ['pan', 'panFine', 'tilt', 'tiltFine', 'skip', 'skip', 'skip', 'skip', 'skip', 'skip', 'd', 'shutter', 'skip', 'skip'],
      stride: 14, shutterOpen: 4, panBounds: [0.25, 0.75], tiltBounds: [0.2, 0.65], mirrorPair: true,
    },
  },
  {
    id: 'adj-focus-spot-4z',
    manufacturer: 'ADJ',
    model: 'Focus Spot 4Z',
    modeName: '16ch',
    group: {
      name: 'ADJ Focus Spot 4Z', role: 'mover', universe: 0, count: 2,
      slots: ['pan', 'panFine', 'tilt', 'tiltFine', 'skip', 'skip', 'skip', 'skip', 'skip', 'shutter', 'd', 'skip', 'zoom', 'skip', 'skip', 'skip'],
      stride: 16, shutterOpen: 255, panBounds: [0.25, 0.75], tiltBounds: [0.2, 0.65], mirrorPair: true,
    },
  },
  {
    id: 'robe-ledbeam-150',
    manufacturer: 'Robe',
    model: 'Robin LEDBeam 150',
    modeName: '16ch RGBW',
    group: {
      name: 'Robe LEDBeam 150', role: 'mover', universe: 0, count: 4,
      slots: ['pan', 'panFine', 'tilt', 'tiltFine', 'skip', 'skip', 'r', 'g', 'b', 'w', 'skip', 'skip', 'zoom', 'shutter', 'd', 'skip'],
      stride: 16, shutterOpen: 32, panBounds: [0.25, 0.75], tiltBounds: [0.2, 0.65], mirrorPair: true,
    },
  },
  {
    id: 'martin-mac-aura',
    manufacturer: 'Martin',
    model: 'MAC Aura',
    modeName: '14ch Standard',
    group: {
      name: 'Martin MAC Aura', role: 'mover', universe: 0, count: 4,
      slots: ['shutter', 'd', 'zoom', 'pan', 'panFine', 'tilt', 'tiltFine', 'skip', 'r', 'g', 'b', 'w', 'skip', 'skip'],
      stride: 14, shutterOpen: 20, panBounds: [0.25, 0.75], tiltBounds: [0.2, 0.65], mirrorPair: true,
    },
  },
  // Built-in hazers start at 0 rather than 0.3: hold channels survive blackout and ignore
  // Rig Ceiling, so patching one should never pump haze or trip smoke detectors unasked.
  {
    id: 'chauvet-hurricane-haze-4d',
    manufacturer: 'Chauvet DJ',
    model: 'Hurricane Haze 4D',
    modeName: '2ch Fan+Haze',
    group: { name: 'Hurricane Haze 4D', role: 'hold', universe: 0, count: 1, slots: ['d', 'd'], stride: 2, hold: 0 },
  },
  {
    id: 'look-unique-21',
    manufacturer: 'Look Solutions',
    model: 'Unique 2.1 Hazer',
    modeName: '2ch Pump+Fan',
    group: { name: 'Unique 2.1 Hazer', role: 'hold', universe: 0, count: 1, slots: ['d', 'd'], stride: 2, hold: 0 },
  },
];

// ── Shared slot & pixel-bar collapsing helpers ───────────────────────

const PIXEL_SLOT_SET = new Set(['r', 'g', 'b', 'w', 'a', 'uv']);

/**
 * If a channel list is a pure periodic repetition of an RGB/RGBW/RGBAW-UV cell
 * (e.g. 6 × `[r,g,b,w]`), collapse it into `{ cells, slots }` for a `bar` group.
 */
function detectPixelBar(slots: string[]): { cells: number; cellSlots: string[] } | null {
  const n = slots.length;
  if (n < 6 || !slots.every((s) => PIXEL_SLOT_SET.has(s))) return null;
  for (const unit of [3, 4, 5, 6]) {
    if (n % unit !== 0) continue;
    const cells = n / unit;
    if (cells < 2) continue;
    const head = slots.slice(0, unit);
    if (!head.includes('r') || !head.includes('g') || !head.includes('b')) continue;
    let matches = true;
    for (let i = unit; i < n; i++) {
      if (slots[i] !== head[i % unit]) { matches = false; break; }
    }
    if (matches) return { cells, cellSlots: head };
  }
  return null;
}

function inferRole(slots: string[], hintText: string, hasHaze: boolean): LightsRole {
  if (hasHaze || /\b(haze|hazer|smoke|fog)\b/i.test(hintText)) return 'hold';
  if (slots.includes('pan') || slots.includes('tilt')) return 'mover';
  if (detectPixelBar(slots) || /\b(bar|strip|batten|pixel|tube)\b/i.test(hintText)) return 'bar';
  if (/\b(blinder|strobe|atomic)\b/i.test(hintText)) return 'accent';
  return 'wash';
}

function buildModeGroup(
  name: string,
  rawSlots: string[],
  hintText: string,
  hasHaze: boolean,
  shutterOpen?: number,
): ParsedFixtureMode {
  const channelCount = rawSlots.length;
  const role = inferRole(rawSlots, hintText, hasHaze);
  const pixel = role === 'bar' ? detectPixelBar(rawSlots) : null;
  const slots = pixel ? pixel.cellSlots : rawSlots;
  const group: Omit<RigFixtureGroup, 'id' | 'start'> = {
    name: words(name, NAME_MOST) ?? 'Imported Fixture',
    role,
    universe: 0,
    count: role === 'hold' ? 1 : role === 'mover' ? 2 : role === 'bar' ? 2 : 4,
    slots,
    stride: channelCount,
    ...(pixel ? { cells: pixel.cells } : {}),
    ...(shutterOpen !== undefined ? { shutterOpen } : {}),
    // Imported fog, haze and fan channels stay a `hold` group the operator can raise,
    // but start at 0 so patching never fires a hazer unasked (including through blackout).
    ...(role === 'hold' ? { hold: 0 } : {}),
    ...(role === 'mover' ? { panBounds: [0.25, 0.75], tiltBounds: [0.2, 0.65], mirrorPair: true } : {}),
    ...(role === 'accent' ? { trigger: 'any' } : {}),
  };
  return { name, channelCount, group };
}

// ── Open Fixture Library (OFL `.json`) parser ────────────────────────

const OFL_COLOR_MAP: Record<string, string> = {
  red: 'r',
  green: 'g',
  blue: 'b',
  white: 'w',
  'warm white': 'w',
  'cold white': 'w',
  'cool white': 'w',
  amber: 'a',
  uv: 'uv',
  cyan: 'c',
  magenta: 'm',
  yellow: 'y',
};

function oflByteFromDefault(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) {
    return Math.max(0, Math.min(255, Math.round(v)));
  }
  if (typeof v === 'string') {
    const pct = /^(\d+(?:\.\d+)?)%$/.exec(v.trim());
    if (pct) return Math.max(0, Math.min(255, Math.round((Number(pct[1]) / 100) * 255)));
  }
  return null;
}

function oflSlotForChannel(
  chName: string,
  chDef: Record<string, unknown> | undefined,
  fineMap: Map<string, string>,
): { slot: string; haze: boolean; shutterOpen?: number } {
  const fineOf = fineMap.get(chName);
  if (fineOf === 'pan') return { slot: 'panFine', haze: false };
  if (fineOf === 'tilt') return { slot: 'tiltFine', haze: false };
  if (fineOf) return { slot: 'skip', haze: false };

  if (!chDef || typeof chDef !== 'object') return { slot: 'skip', haze: false };
  const caps: Record<string, unknown>[] = [];
  if (chDef.capability && typeof chDef.capability === 'object') {
    caps.push(chDef.capability as Record<string, unknown>);
  }
  if (Array.isArray(chDef.capabilities)) {
    for (const c of chDef.capabilities) {
      if (c && typeof c === 'object') caps.push(c as Record<string, unknown>);
    }
  }
  for (const cap of caps) {
    const type = String(cap.type ?? '');
    if (type === 'Intensity') return { slot: 'd', haze: false };
    if (type === 'ColorIntensity') {
      const mapped = OFL_COLOR_MAP[String(cap.color ?? '').toLowerCase()];
      if (mapped) return { slot: mapped, haze: false };
    }
    if (type === 'Pan') return { slot: 'pan', haze: false };
    if (type === 'Tilt') return { slot: 'tilt', haze: false };
    if (type === 'Zoom') return { slot: 'zoom', haze: false };
    if (type === 'Fog' || type === 'FogOutput' || type === 'FogType') return { slot: 'd', haze: true };
    if (type === 'ShutterStrobe') {
      // Find the DMX byte corresponding to `Open` shutter if listed in capabilities.
      let openVal: number | undefined;
      for (const sc of caps) {
        if (String(sc.shutterEffect ?? '').toLowerCase() === 'open') {
          const range = sc.dmxRange;
          if (Array.isArray(range) && typeof range[0] === 'number') {
            openVal = Math.max(0, Math.min(255, Math.round(range[0])));
            break;
          }
        }
      }
      return { slot: 'shutter', haze: false, shutterOpen: openVal ?? 255 };
    }
  }
  // Fallback to channel name heuristics when capability is missing or generic.
  const low = chName.toLowerCase();
  if (/^pan\s*fine$/.test(low)) return { slot: 'panFine', haze: false };
  if (/^tilt\s*fine$/.test(low)) return { slot: 'tiltFine', haze: false };
  if (/^dimmer|intensity|master/.test(low)) return { slot: 'd', haze: false };
  if (/^red\b/.test(low)) return { slot: 'r', haze: false };
  if (/^green\b/.test(low)) return { slot: 'g', haze: false };
  if (/^blue\b/.test(low)) return { slot: 'b', haze: false };
  if (/^(warm |cold |cool )?white\b/.test(low)) return { slot: 'w', haze: false };
  if (/^amber\b/.test(low)) return { slot: 'a', haze: false };
  if (/^uv\b|ultraviolet/.test(low)) return { slot: 'uv', haze: false };
  if (/^cyan\b/.test(low)) return { slot: 'c', haze: false };
  if (/^magenta\b/.test(low)) return { slot: 'm', haze: false };
  if (/^yellow\b/.test(low)) return { slot: 'y', haze: false };
  if (/^pan\b/.test(low)) return { slot: 'pan', haze: false };
  if (/^tilt\b/.test(low)) return { slot: 'tilt', haze: false };
  if (/^zoom\b/.test(low)) return { slot: 'zoom', haze: false };
  if (/^shutter|strobe/.test(low)) return { slot: 'shutter', haze: false, shutterOpen: 255 };
  if (/haze|smoke|fog/.test(low)) return { slot: 'd', haze: true };

  const defByte = oflByteFromDefault(chDef.defaultValue);
  if (defByte !== null && defByte > 0) return { slot: `fixed:${defByte}`, haze: false };
  return { slot: 'skip', haze: false };
}

const MAX_DMX_CHANNELS = 512;

interface OflMappedSlot {
  slot: string;
  haze: boolean;
  shutterOpen?: number;
}

interface OflPixelCoord {
  key: string;
  x: number;
  y: number;
  z: number;
}

function oflOwn<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}

function oflFineMap(channels: Record<string, Record<string, unknown>>): Map<string, string> {
  const fineMap = new Map<string, string>();
  for (const [chKey, def] of Object.entries(channels)) {
    if (!def || !Array.isArray(def.fineChannelAliases) || def.fineChannelAliases.length === 0) continue;
    const coarse = oflSlotForChannel(chKey, def, new Map()).slot;
    const fineAlias = def.fineChannelAliases[0];
    if (typeof fineAlias === 'string') fineMap.set(fineAlias, coarse);
  }
  return fineMap;
}

/** Collect pixel coordinates `[x, y, z]` from OFL `matrix.pixelKeys` or `matrix.pixelCount`. Returns `null` past 512 pixels. */
function oflMatrixCoords(matrix: unknown): OflPixelCoord[] | null {
  if (!matrix || typeof matrix !== 'object' || Array.isArray(matrix)) return [];
  const mx = matrix as Record<string, unknown>;
  const coords: OflPixelCoord[] = [];
  if (Array.isArray(mx.pixelKeys)) {
    // OFL stores `pixelKeys` in `[z][y][x]` order with `null` for physical holes.
    for (let z = 0; z < mx.pixelKeys.length; z++) {
      const plane = mx.pixelKeys[z];
      if (!Array.isArray(plane)) continue;
      for (let y = 0; y < plane.length; y++) {
        const row = plane[y];
        if (!Array.isArray(row)) continue;
        for (let x = 0; x < row.length; x++) {
          const key = row[x];
          if (typeof key !== 'string') continue;
          coords.push({ key, x, y, z });
          if (coords.length > MAX_DMX_CHANNELS) return null;
        }
      }
    }
    return coords;
  }
  if (Array.isArray(mx.pixelCount) && mx.pixelCount.length === 3) {
    const [nx, ny, nz] = mx.pixelCount;
    if (
      typeof nx !== 'number' || typeof ny !== 'number' || typeof nz !== 'number'
      || !Number.isInteger(nx) || !Number.isInteger(ny) || !Number.isInteger(nz)
      || nx < 1 || ny < 1 || nz < 1
    ) {
      return [];
    }
    if (nx * ny * nz > MAX_DMX_CHANNELS) return null;
    const multiAxes = (nx > 1 ? 1 : 0) + (ny > 1 ? 1 : 0) + (nz > 1 ? 1 : 0);
    let idx = 1;
    for (let z = 0; z < nz; z++) {
      for (let y = 0; y < ny; y++) {
        for (let x = 0; x < nx; x++) {
          const key = multiAxes <= 1
            ? String(idx++)
            : nz > 1 ? `${x + 1}-${y + 1}-${z + 1}` : `${x + 1}-${y + 1}`;
          coords.push({ key, x, y, z });
        }
      }
    }
  }
  return coords;
}

/**
 * Resolve OFL `repeatFor` into an ordered list of pixel keys.
 * Supports explicit string key lists and all six `eachPixel` XYZ axis permutations;
 * other forms (e.g. `eachPixelABC`, `eachPixelGroup`) return `[]` rather than guess.
 * Returns `null` when the pixel count exceeds 512 DMX channels.
 */
function oflRepeatKeys(repeatFor: unknown, matrix: unknown): string[] | null {
  if (Array.isArray(repeatFor)) {
    const keys = repeatFor.filter((k): k is string => typeof k === 'string');
    return keys.length <= MAX_DMX_CHANNELS ? keys : null;
  }
  if (typeof repeatFor !== 'string') return [];
  const axisMatch = /^eachPixel([XYZ]{3})$/.exec(repeatFor);
  if (!axisMatch) return [];
  const axes = axisMatch[1].toLowerCase().split('') as ('x' | 'y' | 'z')[];
  if (new Set(axes).size !== 3) return [];
  const coords = oflMatrixCoords(matrix);
  if (coords === null) return null;
  if (coords.length === 0) return [];
  // In OFL `eachPixelXYZ` reads like text: first axis varies fastest, third slowest.
  const [inner, mid, outer] = axes;
  coords.sort((a, b) => (a[outer] - b[outer]) || (a[mid] - b[mid]) || (a[inner] - b[inner]));
  return coords.map((p) => p.key);
}

/**
 * Expand an OFL `{ insert: "matrixChannels", ... }` mode entry into mapped slots.
 * Returns `null` when the expanded block exceeds 512 DMX channels so the caller
 * drops the mode rather than silently truncating its footprint.
 */
function expandOflMatrixInsert(
  entry: Record<string, unknown>,
  matrix: unknown,
  templates: Record<string, Record<string, unknown>>,
  templateFineMap: Map<string, string>,
): OflMappedSlot[] | null {
  if (entry.insert !== 'matrixChannels') return [];
  const order = entry.channelOrder;
  if (order !== 'perPixel' && order !== 'perChannel') return [];
  if (!Array.isArray(entry.templateChannels)) return [];
  const repeatFor = entry.repeatFor;
  const tplList = entry.templateChannels;
  if (tplList.length === 0) return [];

  const pixels = oflRepeatKeys(repeatFor, matrix);
  if (pixels === null) return null;
  if (pixels.length === 0) return [];
  if (pixels.length * tplList.length > MAX_DMX_CHANNELS) return null;

  // Map template names directly (keeping `$pixelKey` intact) so `templates` lookups
  // and `templateFineMap` aliases match the fixture definition's keys.
  const tplSlots: OflMappedSlot[] = tplList.map((ch) => (
    typeof ch === 'string'
      ? oflSlotForChannel(ch, oflOwn(templates, ch), templateFineMap)
      : { slot: 'skip', haze: false }
  ));

  const out: OflMappedSlot[] = [];
  if (order === 'perPixel') {
    for (let i = 0; i < pixels.length; i++) {
      for (const mapped of tplSlots) out.push(mapped);
    }
  } else {
    for (const mapped of tplSlots) {
      for (let i = 0; i < pixels.length; i++) out.push(mapped);
    }
  }
  return out;
}

/** Parse an Open Fixture Library (`.json`) fixture definition into selectable modes. */
export function parseOflFixture(text: string): ParsedFixtureProfile {
  if (text.length > MAX_TEXT_BYTES) throw new Error('Fixture file is too large (max 4 MB).');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Could not parse JSON fixture file.');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Not a valid Open Fixture Library JSON file.');
  }
  const o = raw as Record<string, unknown>;
  const name = words(o.name, NAME_MOST);
  if (!name || !Array.isArray(o.modes) || o.modes.length === 0) {
    throw new Error('Missing fixture name or modes in Open Fixture Library JSON.');
  }
  const available = (o.availableChannels && typeof o.availableChannels === 'object' && !Array.isArray(o.availableChannels))
    ? (o.availableChannels as Record<string, Record<string, unknown>>)
    : {};
  const fineMap = oflFineMap(available);
  const templates = (o.templateChannels && typeof o.templateChannels === 'object' && !Array.isArray(o.templateChannels))
    ? (o.templateChannels as Record<string, Record<string, unknown>>)
    : {};
  const templateFineMap = oflFineMap(templates);

  const categories = Array.isArray(o.categories) ? o.categories.map(String).join(' ') : '';
  const modes: ParsedFixtureMode[] = [];
  for (const m of o.modes) {
    if (!m || typeof m !== 'object' || !Array.isArray((m as Record<string, unknown>).channels)) continue;
    const mo = m as Record<string, unknown>;
    const rawChannels = mo.channels as unknown[];
    const slots: string[] = [];
    let hasHaze = false;
    let shutterOpen: number | undefined;
    let overflow = false;

    const pushMapped = (mapped: OflMappedSlot) => {
      slots.push(mapped.slot);
      if (mapped.haze) hasHaze = true;
      if (mapped.shutterOpen !== undefined && shutterOpen === undefined) shutterOpen = mapped.shutterOpen;
    };

    for (const entry of rawChannels) {
      if (entry === null) {
        slots.push('skip');
      } else if (typeof entry === 'string') {
        pushMapped(oflSlotForChannel(entry, oflOwn(available, entry), fineMap));
      } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const expanded = expandOflMatrixInsert(entry as Record<string, unknown>, o.matrix, templates, templateFineMap);
        if (expanded === null) { overflow = true; break; }
        for (const mapped of expanded) pushMapped(mapped);
      }
      if (slots.length > MAX_DMX_CHANNELS) { overflow = true; break; }
    }
    if (overflow || slots.length === 0 || slots.length > MAX_DMX_CHANNELS) continue;
    const modeName = words(mo.name, 80) ?? `${slots.length}ch`;
    const built = buildModeGroup(name, slots, `${name} ${categories}`, hasHaze, shutterOpen);
    modes.push({ ...built, name: modeName });
  }
  if (modes.length === 0) throw new Error('No usable DMX modes found in Open Fixture Library file.');
  const manufacturer = words(o.manufacturerKey ?? o.manufacturer, 80) ?? 'OFL';
  return { name, manufacturer, source: 'ofl', modes };
}

// ── GDTF (`description.xml` & `.gdtf` ZIP) parser ────────────────────

/** Decode basic XML entities (`&amp;`, `&quot;`, `&lt;`, `&gt;`, `&apos;`). */
function decodeXml(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** Extract `Key="Value"` attributes from an XML opening tag string. */
function parseXmlAttrs(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_][\w:.-]*)\s*=\s*"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag)) !== null) {
    attrs[m[1]] = decodeXml(m[2]);
  }
  return attrs;
}

/** Map a GDTF standard Attribute name (DIN SPEC 15800) to our slot token. */
function gdtfAttrToSlot(attr: string): { slot: string; fine?: string; haze: boolean } {
  const a = attr.trim();
  if (/^Dimmer\b/i.test(a)) return { slot: 'd', haze: false };
  if (/^ColorAdd_R$/i.test(a)) return { slot: 'r', haze: false };
  if (/^ColorAdd_G$/i.test(a)) return { slot: 'g', haze: false };
  if (/^ColorAdd_B$/i.test(a)) return { slot: 'b', haze: false };
  if (/^ColorAdd_(W|WW|CW)$/i.test(a)) return { slot: 'w', haze: false };
  if (/^ColorAdd_(RY|Amber)$/i.test(a)) return { slot: 'a', haze: false };
  if (/^ColorAdd_UV$/i.test(a)) return { slot: 'uv', haze: false };
  if (/^ColorSub_C$/i.test(a)) return { slot: 'c', haze: false };
  if (/^ColorSub_M$/i.test(a)) return { slot: 'm', haze: false };
  if (/^ColorSub_Y$/i.test(a)) return { slot: 'y', haze: false };
  if (/^Pan$/i.test(a)) return { slot: 'pan', fine: 'panFine', haze: false };
  if (/^Tilt$/i.test(a)) return { slot: 'tilt', fine: 'tiltFine', haze: false };
  if (/^Zoom$/i.test(a)) return { slot: 'zoom', haze: false };
  if (/^Shutter\d*$/i.test(a)) return { slot: 'shutter', haze: false };
  if (/^(Smoke|Haze|Fog|Blower)\d*$/i.test(a)) return { slot: 'd', haze: true };
  return { slot: 'skip', haze: false };
}

/** Parse a GDTF DMXValue like `"255/1"` or `"65535/2"` into its 8-bit MSB byte. */
function gdtfDefaultByte(raw: string | undefined): number | null {
  if (!raw) return null;
  const m = /^(\d+)(?:\/(\d+))?/.exec(raw.trim());
  if (!m) return null;
  const val = Number(m[1]);
  const bytes = Number(m[2] || '1');
  if (!Number.isFinite(val)) return null;
  if (bytes >= 2) return Math.max(0, Math.min(255, Math.round(val / Math.pow(256, bytes - 1))));
  return Math.max(0, Math.min(255, Math.round(val)));
}

const MAX_GEOMETRY_DEPTH = 16;
// The walk counts every geometry node, including parts that own no channel, so 170 RGB pixels
// of 30 parts each need more than 4096 steps; 65536 handles bars like that while still cutting
// off wide or doubling reference trees (alongside MAX_GEOMETRY_DEPTH).
const MAX_GEOMETRY_STEPS = 65536;

interface GdtfGeometryBreak {
  dmxBreak: string;
  dmxOffset: number;
}

interface GdtfGeometryNode {
  tag: string;
  name: string;
  refTarget: string;
  breaks: GdtfGeometryBreak[];
  children: GdtfGeometryNode[];
}

interface GdtfGeometryIndex {
  byName: Map<string, GdtfGeometryNode>;
}

interface GdtfModeShifts {
  shiftsByGeometry: Map<string, Set<number>>;
  overwriteShifts: Map<string, Set<number>>;
  skippedBreakGeometries: Set<string>;
  overflow: boolean;
}

/**
 * Scan the XML slice between `start` and `end`, invoking `onTag` for each
 * opening, closing, or self-closing tag while skipping comments, processing
 * instructions, and CDATA sections and ignoring `>` inside quoted attributes.
 */
function scanXmlTags(
  xml: string,
  start: number,
  end: number,
  onTag: (closing: boolean, selfClosing: boolean, tagName: string, rawAttrs: string) => boolean | void,
): void {
  let i = start;
  while (i < end) {
    const lt = xml.indexOf('<', i);
    if (lt < 0 || lt >= end) break;
    if (xml.startsWith('<!--', lt)) {
      const close = xml.indexOf('-->', lt + 4);
      i = close < 0 || close + 3 > end ? end : close + 3;
      continue;
    }
    if (xml.startsWith('<![CDATA[', lt)) {
      const close = xml.indexOf(']]>', lt + 9);
      i = close < 0 || close + 3 > end ? end : close + 3;
      continue;
    }
    if (xml.startsWith('<?', lt)) {
      const close = xml.indexOf('?>', lt + 2);
      i = close < 0 || close + 2 > end ? end : close + 2;
      continue;
    }
    let gt = lt + 1;
    let quote = '';
    while (gt < end) {
      const ch = xml[gt];
      if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      gt++;
    }
    if (gt >= end) break;
    let raw = xml.slice(lt + 1, gt).trim();
    i = gt + 1;
    if (!raw || raw.startsWith('!')) continue;
    const closing = raw.startsWith('/');
    if (closing) raw = raw.slice(1).trimStart();
    const selfClosing = !closing && raw.endsWith('/');
    if (selfClosing) raw = raw.slice(0, -1).trimEnd();
    const nameMatch = /^([A-Za-z_][\w:.-]*)/.exec(raw);
    if (!nameMatch) continue;
    const tagName = nameMatch[1];
    const rawAttrs = raw.slice(tagName.length);
    if (onTag(closing, selfClosing, tagName, rawAttrs) === false) break;
  }
}

/**
 * Parse the `<Geometries>` section inside `<FixtureType>` into a name-indexed
 * tree. Geometry definitions are keyed in a `Map` (never a plain object) so
 * names like `constructor` or `__proto__` are safe, and `GeometryReference`
 * nodes are never indexed as definitions so a reference cannot shadow its target.
 */
function parseGdtfGeometries(xml: string, ftBodyStart: number): GdtfGeometryIndex {
  const byName = new Map<string, GdtfGeometryNode>();
  const stack: GdtfGeometryNode[] = [];
  let inGeometries = false;

  scanXmlTags(xml, ftBodyStart, xml.length, (closing, selfClosing, tagName, rawAttrs) => {
    const low = tagName.toLowerCase();
    if (closing) {
      if (low === 'fixturetype') return false;
      if (inGeometries && low === 'geometries') return false;
      if (inGeometries) {
        for (let idx = stack.length - 1; idx >= 0; idx--) {
          if (stack[idx].tag === low) { stack.length = idx; break; }
        }
      }
      return;
    }
    if (!inGeometries) {
      if (low === 'geometries') {
        if (selfClosing) return false;
        inGeometries = true;
      }
      return;
    }
    const attrs = parseXmlAttrs(rawAttrs);
    const parent = stack[stack.length - 1];
    if (low === 'break') {
      if (parent && parent.tag === 'geometryreference') {
        const dmxBreak = (attrs.DMXBreak ?? '').trim() || '1';
        const rawOffset = (attrs.DMXOffset ?? '').trim();
        // GDTF DMXAddress may be an absolute address or `Universe.Address` (both 1-based);
        // parse the dotted form from the text so `1.10` becomes address 10 rather than 1.1.
        const split = /^(\d+)\.(\d+)$/.exec(rawOffset);
        const dmxOffset = rawOffset === '' ? 1
          : split ? (Number(split[1]) - 1) * MAX_DMX_CHANNELS + Number(split[2]) : Number(rawOffset);
        if (Number.isInteger(dmxOffset) && dmxOffset >= 1) {
          parent.breaks.push({ dmxBreak, dmxOffset });
        }
      }
      return;
    }
    const node: GdtfGeometryNode = {
      tag: low,
      name: attrs.Name ?? '',
      refTarget: low === 'geometryreference' ? (attrs.Geometry ?? '') : '',
      breaks: [],
      children: [],
    };
    if (low !== 'geometryreference' && node.name && !byName.has(node.name)) {
      byName.set(node.name, node);
    }
    if (parent && parent.tag !== 'geometryreference') {
      parent.children.push(node);
    }
    if (!selfClosing) stack.push(node);
  });

  return { byName };
}

/**
 * Walk a mode's root geometry tree to collect the 0-based DMX offset shifts at
 * which each geometry appears on break 1, plus a separate set for `Overwrite`
 * channels (which take the reference's last `<Break>`). A reference with no
 * `<Break>` defaults to break 1, offset 1 per GDTF. Higher breaks (`DMXBreak="2"`
 * etc.) are left out because `RigFixtureGroup` addresses one contiguous DMX
 * start; a target reached only through references on break 2 or higher is
 * marked skipped so its channels are not silently placed at offset 1.
 */
function collectGdtfGeometryShifts(geometries: GdtfGeometryIndex, rootName: string): GdtfModeShifts | null {
  const root = geometries.byName.get(rootName);
  if (!root) return null;

  const shiftsByGeometry = new Map<string, Set<number>>();
  const overwriteShifts = new Map<string, Set<number>>();
  const skippedBreakGeometries = new Set<string>();
  const active = new Set<GdtfGeometryNode>();
  let steps = 0;
  let overflow = false;

  const markSubtreeSkipped = (node: GdtfGeometryNode, depth: number, seen: Set<GdtfGeometryNode>) => {
    if (depth > MAX_GEOMETRY_DEPTH || ++steps > MAX_GEOMETRY_STEPS) { overflow = true; return; }
    if (seen.has(node)) return;
    seen.add(node);
    if (node.tag === 'geometryreference') {
      const target = geometries.byName.get(node.refTarget);
      if (target) markSubtreeSkipped(target, depth + 1, seen);
      return;
    }
    if (node.name) skippedBreakGeometries.add(node.name);
    for (const child of node.children) markSubtreeSkipped(child, depth + 1, seen);
  };

  const walk = (node: GdtfGeometryNode, shift: number, overwrite: number | null, depth: number) => {
    if (overflow) return;
    if (depth > MAX_GEOMETRY_DEPTH || ++steps > MAX_GEOMETRY_STEPS) { overflow = true; return; }
    if (active.has(node)) return;
    active.add(node);

    if (node.name) {
      let shifts = shiftsByGeometry.get(node.name);
      if (!shifts) { shifts = new Set<number>(); shiftsByGeometry.set(node.name, shifts); }
      shifts.add(shift);
      if (overwrite !== null) {
        let placed = overwriteShifts.get(node.name);
        if (!placed) { placed = new Set<number>(); overwriteShifts.set(node.name, placed); }
        placed.add(overwrite);
      }
    }

    for (const child of node.children) {
      if (child.tag === 'geometryreference') {
        const target = geometries.byName.get(child.refTarget);
        if (!target) continue;
        // Per GDTF, both Break attributes default to 1, so a reference with no Break
        // sits at break 1, offset 1. Break-1 channels take the first break-1 entry,
        // while Overwrite channels take the last Break entry (both its break number
        // and its offset); break 2+ belongs to a separate DMX patch start that our
        // single-start RigFixtureGroup cannot express, so an Overwrite channel whose
        // last Break is break 2 or higher is left out with it.
        const breaks = child.breaks.length > 0 ? child.breaks : [{ dmxBreak: '1', dmxOffset: 1 }];
        const breakOne = breaks.find((b) => b.dmxBreak === '1');
        const last = breaks[breaks.length - 1];
        if (!breakOne) {
          markSubtreeSkipped(target, depth + 1, new Set(active));
          continue;
        }
        const nextShift = shift + (breakOne.dmxOffset - 1);
        const nextOverwrite = last.dmxBreak === '1' ? shift + (last.dmxOffset - 1) : null;
        if (nextShift >= MAX_DMX_CHANNELS || (nextOverwrite ?? 0) >= MAX_DMX_CHANNELS) { overflow = true; break; }
        walk(target, nextShift, nextOverwrite, depth + 1);
      } else {
        walk(child, shift, overwrite, depth + 1);
      }
      if (overflow) break;
    }

    active.delete(node);
  };

  walk(root, 0, 0, 0);
  return { shiftsByGeometry, overwriteShifts, skippedBreakGeometries, overflow };
}

/** Parse a GDTF `description.xml` string into selectable fixture modes. */
export function parseGdtfXml(xml: string): ParsedFixtureProfile {
  if (xml.length > MAX_TEXT_BYTES) throw new Error('GDTF description.xml is too large (max 4 MB).');
  const ftMatch = /<FixtureType\b([^>]*)>/i.exec(xml);
  if (!ftMatch) throw new Error('Not a valid GDTF description.xml (missing <FixtureType>).');
  const ftAttrs = parseXmlAttrs(ftMatch[1]);
  const name = words(ftAttrs.LongName || ftAttrs.Name || ftAttrs.ShortName, NAME_MOST) ?? 'GDTF Fixture';
  const manufacturer = words(ftAttrs.Manufacturer, 80) ?? 'GDTF';
  const geometries = parseGdtfGeometries(xml, ftMatch.index + ftMatch[0].length);

  const modes: ParsedFixtureMode[] = [];
  const modeRe = /<DMXMode\b([^>]*)>([\s\S]*?)<\/DMXMode>/gi;
  let modeMatch: RegExpExecArray | null;
  while ((modeMatch = modeRe.exec(xml)) !== null) {
    const modeAttrs = parseXmlAttrs(modeMatch[1]);
    const modeName = words(modeAttrs.Name, 80) ?? `Mode ${modes.length + 1}`;
    const body = modeMatch[2];
    const geometryShifts = modeAttrs.Geometry
      ? collectGdtfGeometryShifts(geometries, modeAttrs.Geometry)
      : null;
    if (geometryShifts?.overflow) continue;

    const slotByOffset = new Map<number, string>();
    let maxOffset = 0;
    let overflow = false;
    let hasHaze = false;
    let shutterOpen: number | undefined;

    const chRe = /<DMXChannel\b([^>]*)(?:\/>|>([\s\S]*?)<\/DMXChannel>)/gi;
    let chMatch: RegExpExecArray | null;
    while ((chMatch = chRe.exec(body)) !== null) {
      const chAttrs = parseXmlAttrs(chMatch[1]);
      // Stick to break 1 (or omitted / Overwrite, which inherits the referencing break);
      // channels on break 2+ belong to a separate DMX patch start and would collide on offset 1.
      const chBreak = (chAttrs.DMXBreak ?? '').trim().toLowerCase();
      if (chBreak && chBreak !== '1' && chBreak !== 'overwrite') continue;

      const chGeom = chAttrs.Geometry ?? '';
      let shifts: Iterable<number>;
      if (!geometryShifts || !chGeom) {
        shifts = [0];
      } else {
        const placed = geometryShifts.shiftsByGeometry.has(chGeom);
        const mappedShifts = (chBreak === 'overwrite' ? geometryShifts.overwriteShifts : geometryShifts.shiftsByGeometry).get(chGeom);
        if (mappedShifts && mappedShifts.size > 0) {
          shifts = mappedShifts;
        } else if (placed || geometryShifts.skippedBreakGeometries.has(chGeom)) {
          // Skip break-2-only geometries, and Overwrite channels whose reference's last Break was 2+.
          continue;
        } else {
          shifts = [0];
        }
      }

      const chBody = chMatch[2] ?? '';
      const offsetStr = chAttrs.Offset ?? '';
      const offsets = offsetStr
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= MAX_DMX_CHANNELS);
      if (offsets.length === 0) continue;

      // Primary attribute: prefer first <ChannelFunction Attribute="..."> inside the channel, else InitialFunction.
      const fnMatch = /<ChannelFunction\b([^>]*)>/i.exec(chBody);
      const fnAttrs = fnMatch ? parseXmlAttrs(fnMatch[1]) : {};
      let attr = fnAttrs.Attribute ?? '';
      if (!attr && chAttrs.InitialFunction) {
        const parts = chAttrs.InitialFunction.split('.');
        attr = parts[parts.length - 1] ?? '';
      }
      const mapped = gdtfAttrToSlot(attr);
      if (mapped.haze) hasHaze = true;

      if (mapped.slot === 'shutter' && shutterOpen === undefined) {
        // Check for an explicit Open ChannelSet or Default DMX value.
        const openSet = /<ChannelSet\b[^>]*Name\s*=\s*"[^"]*open[^"]*"[^>]*>/i.exec(chBody);
        const openAttrs = openSet ? parseXmlAttrs(openSet[0]) : {};
        const openFromSet = gdtfDefaultByte(openAttrs.DMXFrom);
        const openFromDef = gdtfDefaultByte(fnAttrs.Default ?? chAttrs.Default);
        shutterOpen = openFromSet ?? openFromDef ?? 255;
      }

      const defByte = gdtfDefaultByte(chAttrs.Default ?? fnAttrs.Default);
      const primarySlot = mapped.slot === 'skip' && defByte !== null && defByte > 0
        ? `fixed:${defByte}`
        : mapped.slot;

      for (const shift of shifts) {
        const coarseOffset = offsets[0] + shift;
        if (coarseOffset > MAX_DMX_CHANNELS) { overflow = true; break; }
        slotByOffset.set(coarseOffset, primarySlot);
        if (coarseOffset > maxOffset) maxOffset = coarseOffset;
        if (offsets.length >= 2) {
          const fineOffset = offsets[1] + shift;
          if (fineOffset > MAX_DMX_CHANNELS) { overflow = true; break; }
          slotByOffset.set(fineOffset, mapped.fine ?? 'skip');
          if (fineOffset > maxOffset) maxOffset = fineOffset;
        }
      }
      if (overflow) break;
    }

    if (overflow || maxOffset === 0 || maxOffset > MAX_DMX_CHANNELS) continue;
    const slots: string[] = [];
    for (let i = 1; i <= maxOffset; i++) {
      slots.push(slotByOffset.get(i) ?? 'skip');
    }
    const built = buildModeGroup(name, slots, `${name} ${modeName}`, hasHaze, shutterOpen);
    modes.push({ ...built, name: modeName });
  }

  if (modes.length === 0) throw new Error('No DMX modes found in GDTF description.xml.');
  return { name, manufacturer, source: 'gdtf', modes };
}

/**
 * Minimal zero-dependency ZIP reader for `.gdtf` archives: locates the named
 * entry in the Central Directory (or Local File Headers) and inflates Store (0)
 * or Deflate (8) entries using the standard Web `DecompressionStream`.
 */
export async function extractZipEntry(bytes: Uint8Array, targetName: string): Promise<Uint8Array | null> {
  if (bytes.byteLength > MAX_ARCHIVE_BYTES) throw new Error('Archive exceeds 8 MB limit.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8');
  const wanted = targetName.toLowerCase();

  // Locate End of Central Directory (signature 0x06054b50) from the end of the file.
  let eocd = -1;
  const minPos = Math.max(0, bytes.byteLength - 65557);
  for (let i = bytes.byteLength - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;

  const cdCount = view.getUint16(eocd + 10, true);
  let pos = view.getUint32(eocd + 16, true);
  for (let entry = 0; entry < cdCount; entry++) {
    if (pos + 46 > bytes.byteLength || view.getUint32(pos, true) !== 0x02014b50) break;
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const uncompSize = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const entryName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    if (entryName.toLowerCase() !== wanted && !entryName.toLowerCase().endsWith(`/${wanted}`)) continue;
    if (uncompSize > MAX_TEXT_BYTES) throw new Error(`${entryName} exceeds 4 MB uncompressed limit.`);
    if (localOffset + 30 > bytes.byteLength || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error('Malformed GDTF ZIP local header.');
    }
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    if (dataStart + compSize > bytes.byteLength) throw new Error('Truncated GDTF archive.');
    const payload = bytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) return new Uint8Array(payload);
    if (method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('This browser cannot inflate compressed .gdtf files; import description.xml directly.');
      }
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(new Uint8Array(payload));
      writer.close();
      const chunks: Uint8Array[] = [];
      let total = 0;
      const reader = ds.readable.getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_TEXT_BYTES) throw new Error('Inflated GDTF description.xml exceeds 4 MB limit.');
        chunks.push(value);
      }
      const out = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) { out.set(c, off); off += c.byteLength; }
      return out;
    }
    throw new Error(`Unsupported ZIP compression method (${method}) in .gdtf archive.`);
  }
  return null;
}

/**
 * Import a fixture profile from raw file bytes (`.gdtf` ZIP archive, GDTF
 * `description.xml`, or Open Fixture Library `.json`).
 */
export async function parseFixtureBytes(bytes: Uint8Array, fileName = ''): Promise<ParsedFixtureProfile> {
  if (bytes.byteLength === 0) throw new Error('Fixture file is empty.');
  if (bytes.byteLength > MAX_ARCHIVE_BYTES) throw new Error('Fixture file is too large (max 8 MB).');
  const isZip = bytes.byteLength >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (isZip || /\.gdtf$/i.test(fileName)) {
    const xmlBytes = await extractZipEntry(bytes, 'description.xml');
    if (!xmlBytes) throw new Error('GDTF archive does not contain description.xml.');
    return parseGdtfXml(new TextDecoder('utf-8').decode(xmlBytes));
  }
  const text = new TextDecoder('utf-8').decode(bytes).trimStart();
  if (text.startsWith('<') || /\.xml$/i.test(fileName)) {
    return parseGdtfXml(text);
  }
  return parseOflFixture(text);
}
