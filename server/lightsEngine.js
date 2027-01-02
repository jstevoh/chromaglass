/**
 * Multi-fixture DMX frame synthesizer for small-club rigs (PLAN 63-2).
 *
 * A club rig is rarely four identical RGB pars: a 50–300 cap room usually has
 * wash pars, flanking LED pixel bars, a few moving heads hung above the stage,
 * a pair of blinders, and a hazer that must keep running when the music drops
 * to black. Rather than pulling in a full fixture library or GDTF parser
 * (deferred to 63-6), each fixture group is described by its role and an
 * ordered list of channel slots (`d`, `r`, `g`, `b`, `w`, `a`, `uv`, `pan`,
 * `panFine`, `tilt`, `tiltFine`, `zoom`, `shutter`, `fixed`, `skip`) plus a
 * `stride` so unknown or extra vendor channels are skipped cleanly.
 *
 * Everything here is pure JavaScript with no I/O, no timers, and no imports
 * from `src/` or `artnet.js` (avoiding circular dependencies). Callers either
 * call `synthesizeFrames(rig, state, dt, memory)` directly for deterministic
 * frame-by-frame synthesis, or wrap it with `createLightsEngine()` for a live
 * UDP tick loop.
 */

export const ENGINE_UNIVERSE_SIZE = 512;

/** Fixture roles a small-club rig can assign to any patched group. */
export const LIGHTS_ROLES = ['wash', 'accent', 'bar', 'mover', 'hold'];
/** Spatial wall zone assignments supported on fixture groups (PLAN 63-4). */
export const LIGHTS_ZONES = ['auto', 'left', 'centre', 'right', 'top', 'bottom', 'edge', 'edge-left', 'edge-right'];

/**
 * Channel slot tokens supported in a fixture group's `slots` array.
 * `fixed` may also be written as `fixed:<0..255>` (e.g. `fixed:255`) for
 * compact inline constants such as lamp-on or macro-disable channels.
 */
export const LIGHTS_SLOTS = [
  'd', 'r', 'g', 'b', 'w', 'a', 'uv', 'c', 'm', 'y',
  'pan', 'panFine', 'tilt', 'tiltFine',
  'zoom', 'shutter', 'fixed', 'skip',
];

/** Default global brightness cap so house lights frame the projected plate rather than washing it out. */
export const ENGINE_DEFAULT_CEILING = 0.75;
/** Default audio/motion reactivity (0 = calm colour wash, 1 = peak-hour beat accents and sweeps). */
export const ENGINE_DEFAULT_ENERGY = 0.5;
/** WCAG / ChromaGlass Flash Limit ceiling: never more than 3 sustained flashes per second. */
export const FLASH_LIMIT_HZ = 3;
/** Minimum gap between accent flash onsets under Flash Limit (340 ms → ≤ 2.94 Hz sustained). */
export const FLASH_MIN_INTERVAL_MS = 340;
const FLASH_WINDOW_MS = 1000;

/** Named legacy channel orders from `ARTNET_ORDER` / 63-1, mapped onto slot arrays. */
const LEGACY_ORDERS = {
  rgb: ['r', 'g', 'b'],
  grb: ['g', 'r', 'b'],
  brg: ['b', 'r', 'g'],
  rgbw: ['r', 'g', 'b', 'w'],
  drgb: ['d', 'r', 'g', 'b'],
  drgbw: ['d', 'r', 'g', 'b', 'w'],
};

const COLOR_SLOTS = new Set(['r', 'g', 'b', 'w', 'a', 'uv', 'c', 'm', 'y']);
const SLOT_SET = new Set(LIGHTS_SLOTS);
const ROLE_SET = new Set(LIGHTS_ROLES);
const ZONE_SET = new Set(LIGHTS_ZONES);
const TRIGGER_SET = new Set(['beat', 'kick', 'snare', 'any']);
const CURVE_SET = new Set(['linear', 'square']);

/**
 * Reference Capture 2026 Student Edition small-club rig (docs/plan/63-club-lights.md).
 * Art-Net Universe 0, Ch 1–120: 6 RGBW wash pars, 2 six-cell RGBW pixel bars,
 * 4 eleven-channel moving heads (mirrored L/R inside safe pan/tilt bounds),
 * 2 single-channel blinders, and 1 two-channel hazer starting at 0% (raised by hand).
 */
export const CAPTURE_REFERENCE_RIG = Object.freeze({
  ceiling: ENGINE_DEFAULT_CEILING,
  energy: ENGINE_DEFAULT_ENERGY,
  flashLimit: true,
  fixtures: [
    {
      id: 'wash-1',
      name: 'Wash Pars',
      role: 'wash',
      universe: 0,
      start: 1,
      count: 6,
      slots: ['r', 'g', 'b', 'w'],
      stride: 4,
    },
    {
      id: 'bar-1',
      name: 'Flanking LED Strips',
      role: 'bar',
      universe: 0,
      start: 25,
      count: 2,
      cells: 6,
      slots: ['r', 'g', 'b', 'w'],
      stride: 24,
    },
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
    {
      id: 'accent-1',
      name: 'Blinders',
      role: 'accent',
      universe: 0,
      start: 117,
      count: 2,
      slots: ['d'],
      stride: 1,
      trigger: 'any',
    },
    {
      id: 'hold-1',
      name: 'Smoke Box Hazer',
      role: 'hold',
      universe: 0,
      start: 119,
      count: 1,
      slots: ['d', 'd'],
      stride: 2,
      hold: 0,
    },
  ],
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const unit = (v, fallback = 0) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? clamp(n, 0, 1) : fallback;
};
const clampInt = (v, fallback, lo, hi) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? clamp(Math.round(n), lo, hi) : fallback;
};
const byte = (v) => clamp(Math.round(Number.isFinite(v) ? v : 0), 0, 255);

/** Parse `#rrggbb` into 0..255 triples; anything unreadable is black. */
function parseHex(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ''));
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/**
 * Parse one slot entry into `{ kind, value }`.
 * Accepts plain strings (`'r'`, `'panFine'`, `'fixed:200'`) or objects
 * (`{ slot: 'fixed', value: 200 }`). Unrecognised entries become `'skip'` so a
 * malformed patch never writes garbage onto an adjacent fixture.
 */
function parseSlot(raw, index, fixedMap, defaultFixed) {
  if (raw && typeof raw === 'object') {
    const token = typeof raw.kind === 'string' ? raw.kind : raw.slot;
    const kind = typeof token === 'string' && SLOT_SET.has(token) ? token : 'skip';
    const val = kind === 'fixed' ? byte(raw.value ?? fixedMap?.[index] ?? defaultFixed) : 0;
    return { kind, value: val };
  }
  const text = String(raw ?? '').trim();
  if (text.startsWith('fixed:')) {
    return { kind: 'fixed', value: byte(Number(text.slice(6))) };
  }
  if (!SLOT_SET.has(text)) return { kind: 'skip', value: 0 };
  const val = text === 'fixed' ? byte(fixedMap?.[index] ?? defaultFixed) : 0;
  return { kind: text, value: val };
}

/** Normalize a `[min, max]` pan or tilt safe range to sorted 0..1 bounds. */
function normalizeBounds(raw, fallback) {
  if (!Array.isArray(raw) || raw.length < 2) return fallback;
  const a = unit(raw[0], fallback[0]);
  const b = unit(raw[1], fallback[1]);
  return a <= b ? [a, b] : [b, a];
}

/**
 * Normalize one fixture group into a safe, bounded patch record.
 * Returns null only if `raw` is not an object or has no usable slots.
 */
export function normalizeFixtureGroup(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const role = ROLE_SET.has(raw.role) ? raw.role : 'wash';
  const orderKey = typeof raw.order === 'string' ? raw.order.toLowerCase() : '';
  const rawSlots = Array.isArray(raw.slots)
    ? raw.slots
    // Own properties only: inherited names such as `constructor`, `toString`,
    // `hasOwnProperty` and `__proto__` exist on every plain object, so reading
    // `LEGACY_ORDERS[orderKey]` directly returned a function (throwing on
    // `.map`) or `Object.prototype` (no `.length`, dropping the group).
    : (Object.hasOwn(LEGACY_ORDERS, orderKey) ? LEGACY_ORDERS[orderKey] : LEGACY_ORDERS.rgbw);
  if (!rawSlots.length) return null;
  const fixedMap = raw.fixed && typeof raw.fixed === 'object' ? raw.fixed : null;
  const defaultFixed = byte(raw.fixedValue ?? 0);
  const slots = rawSlots.map((s, i) => parseSlot(s, i, fixedMap, defaultFixed));
  const cells = role === 'bar' ? clampInt(raw.cells, 1, 1, 170) : 1;
  const minStride = slots.length * cells;
  const stride = clampInt(raw.stride, minStride, minStride, ENGINE_UNIVERSE_SIZE);
  const holdValues = Array.isArray(raw.holdValues) ? raw.holdValues.map(byte) : null;
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `${role}-${index + 1}`,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : `${role} ${index + 1}`,
    role,
    universe: clampInt(raw.universe, 0, 0, 32767),
    start: clampInt(raw.start, 1, 1, ENGINE_UNIVERSE_SIZE),
    count: clampInt(raw.count, 1, 1, 170),
    cells,
    slots,
    stride,
    ceiling: unit(raw.ceiling, 1),
    shutterOpen: byte(raw.shutterOpen ?? 255),
    // Hold fixtures start at 0 unless a level is written down (PLAN 63-rev-holdzero):
    // a hazer with no level or an unreadable one must never fire at 30% unasked, and
    // once an operator sets a level it is kept as written.
    hold: unit(raw.hold, 0),
    holdValues,
    panBounds: normalizeBounds(raw.panBounds, [0.25, 0.75]),
    tiltBounds: normalizeBounds(raw.tiltBounds, [0.25, 0.75]),
    mirrorPair: Boolean(raw.mirrorPair),
    invertPan: Boolean(raw.invertPan),
    invertTilt: Boolean(raw.invertTilt),
    trigger: TRIGGER_SET.has(raw.trigger) ? raw.trigger : 'any',
    zone: typeof raw.zone === 'string' && ZONE_SET.has(raw.zone) ? raw.zone : null,
    dimmerCurve: CURVE_SET.has(raw.dimmerCurve) ? raw.dimmerCurve : 'linear',
    whiteBalance: typeof raw.whiteBalance === 'number' && Number.isFinite(raw.whiteBalance) ? clamp(raw.whiteBalance, -1, 1) : 0,
  };
}

/**
 * Normalize a venue rig description. Always returns a valid object so frame
 * synthesis never has to guard against partial or malformed inputs.
 */
export function normalizeRig(rig) {
  const src = rig && typeof rig === 'object' ? rig : {};
  const list = Array.isArray(src.fixtures) ? src.fixtures : [];
  const fixtures = [];
  for (let i = 0; i < list.length; i++) {
    const g = normalizeFixtureGroup(list[i], i);
    if (g) fixtures.push(g);
  }
  return {
    ceiling: unit(src.ceiling, ENGINE_DEFAULT_CEILING),
    energy: unit(src.energy, ENGINE_DEFAULT_ENERGY),
    flashLimit: src.flashLimit !== false,
    vivid: src.vivid !== false,
    spatial: src.spatial !== false,
    fadeMs: clampInt(src.fadeMs, 0, 0, 5000),
    fixtures,
  };
}

/**
 * Groups in `rig` whose fixtures run past channel 512 and are skipped by
 * `synthesizeFrames` (PLAN 63-rev-past512). Counts the channels a fixture
 * itself writes (`slots.length * cells`) rather than `stride`, matching the
 * engine's bounds check: a four-channel head patched 24 apart at start 505
 * ends on channel 508, is lit, and is not named.
 */
export function rigOverflow(rig) {
  const normalized = normalizeRig(rig);
  const out = [];
  for (const group of normalized.fixtures) {
    const width = group.slots.length * group.cells;
    let fits = 0;
    for (let f = 0; f < group.count; f++) {
      const base = group.start - 1 + f * group.stride;
      if (base < 0 || base + width > ENGINE_UNIVERSE_SIZE) break;
      fits++;
    }
    if (fits < group.count) out.push({ id: group.id, fits, count: group.count });
  }
  return out;
}

/**
 * Map a legacy `ARTNET_*` / 63-1 flat configuration onto a single-group `wash`
 * rig. Because `wash` distributes layers round-robin with identical RGBW white
 * extraction and dimmer calculation, existing env launches produce the exact
 * same DMX bytes as `buildUniverse`.
 */
export function rigFromArtnetConfig(cfg = {}) {
  const order = typeof cfg.order === 'string' && cfg.order.toLowerCase() in LEGACY_ORDERS
    ? cfg.order.toLowerCase()
    : 'rgb';
  const slots = LEGACY_ORDERS[order];
  return normalizeRig({
    ceiling: cfg.ceiling ?? 1,
    energy: cfg.energy ?? ENGINE_DEFAULT_ENERGY,
    flashLimit: cfg.flashLimit !== false,
    vivid: false,
    spatial: false,
    fadeMs: cfg.fadeMs ?? 0,
    fixtures: [{
      id: 'wash-1',
      name: 'Wash',
      role: 'wash',
      universe: cfg.universe ?? 0,
      start: cfg.start ?? 1,
      count: cfg.count ?? 4,
      slots,
      stride: slots.length,
    }],
  });
}

/**
 * Fresh mutable synthesizer memory for stateful envelopes, Flash Limit
 * timestamps, and smooth mover motion. Kept as plain JSON-friendly fields so
 * tests can inspect or seed it without poking at closures.
 */
export function createEngineState() {
  return {
    timeMs: 0,
    panPhase: 0,
    tiltPhase: 0,
    barPhase: 0,
    beatCount: 0,
    beatPulse: 0,
    smoothSpeed: 0,
    smoothLevel: 0,
    smoothBass: 0,
    soundActive: false,
    accentEnv: 0,
    accentEnvs: { beat: 0, kick: 0, snare: 0, any: 0 },
    prevKick: 0,
    prevSnare: 0,
    /** Per-fixture smoothed mover pan/tilt positions so formation changes glide instead of snapping. */
    moverPos: {},
    /** Timestamps (in engine `timeMs`) of accent flash onsets in the recent 1 s window. */
    flashTimes: [],
  };
}

/**
 * Boost chroma on DMX colours so liquid dye averages (often 40–60% saturated)
 * read as vivid, locked-in beams in a dark room rather than washed-out beige.
 * Preserves peak brightness so dimmer scaling stays accurate.
 */
function saturateRgb(r, g, b, boost = 0.55) {
  const hi = Math.max(r, g, b);
  const lo = Math.min(r, g, b);
  if (hi <= 0 || hi === lo) return [r, g, b];
  const floor = lo * (1 - boost);
  const span = hi - lo;
  const targetSpan = hi - floor;
  const scale = targetSpan / span;
  return [
    hi - (hi - r) * scale,
    hi - (hi - g) * scale,
    hi - (hi - b) * scale,
  ];
}

/**
 * Decompose an RGB triple (already scaled 0..255) into multi-chip colour slots
 * (`r`, `g`, `b`, `w`, `a`, `uv`, `c`, `m`, `y`, `d`).
 *
 * White extraction matches `buildUniverse` verbatim so RGBW washes stay at the
 * same perceived brightness instead of adding a fourth lamp's worth of white on
 * top. Subtractive `c`/`m`/`y` normalises hue to peak brightness before
 * inverting (`255 - channel/peak*255`) so dimmed colours stay saturated on CMY
 * moving heads while `d` handles intensity.
 */
function colourChannels(rIn, gIn, bIn, slotKinds, vivid = false) {
  const [rv, gv, bv] = vivid ? saturateRgb(rIn, gIn, bIn) : [rIn, gIn, bIn];
  const r0 = byte(rv);
  const g0 = byte(gv);
  const b0 = byte(bv);
  const hasW = slotKinds.has('w');
  const hasA = slotKinds.has('a');
  const hasUv = slotKinds.has('uv');

  const peak = Math.max(r0, g0, b0);
  // Subtractive CMY for discharge / LED moving heads (Robe, Martin, Vari-Lite, Clay Paky).
  // With a dimmer channel the flags carry hue only and `d` the level. With none the flags
  // are the only thing between the lamp and the room, so they carry the level too, plain
  // `255 - channel`: hue-only flags there sent black as 0, 0, 0, which is open white, and a
  // blackout lit the head at full (review 2026-12-27, B3).
  const flags = slotKinds.has('d') ? peak : 255;
  const c = flags > 0 ? byte(255 - (r0 / flags) * 255) : 0;
  const m = flags > 0 ? byte(255 - (g0 / flags) * 255) : 0;
  const y = flags > 0 ? byte(255 - (b0 / flags) * 255) : 0;

  const w = Math.min(r0, g0, b0);
  let r = hasW ? r0 - w : r0;
  let g = hasW ? g0 - w : g0;
  let b = hasW ? b0 - w : b0;

  let a = 0;
  if (hasA && r > b) {
    const warmth = 1 - b / Math.max(1, r);
    a = byte(Math.min(r, g) * warmth);
    r = byte(r - a);
    g = byte(g - Math.round(a * 0.65));
  }

  let uv = 0;
  if (hasUv && b > g) {
    const deep = 1 - g / Math.max(1, b);
    const violet = 0.4 + 0.6 * Math.min(1, r / Math.max(1, b));
    uv = byte(b * deep * violet);
    b = byte(b - Math.round(uv * 0.5));
  }

  return { r, g, b, w, a, uv, c, m, y, d: peak };
}

/** Linearly blend two `#rrggbb` / `[r,g,b]` colours at factor `t` in `0..1`. */
function mixRgb(c0, c1, t) {
  const f = clamp(t, 0, 1);
  return [
    c0[0] + (c1[0] - c0[0]) * f,
    c0[1] + (c1[1] - c0[1]) * f,
    c0[2] + (c1[2] - c0[2]) * f,
  ];
}

/** Sample a non-wrapping open arc of RGB triples at `t` in `0..1`. */
function sampleArc(stops, t) {
  if (!stops.length) return [0, 0, 0];
  if (stops.length === 1) return stops[0];
  const u = clamp(t, 0, 1) * (stops.length - 1);
  const i0 = Math.min(stops.length - 1, Math.floor(u));
  const i1 = Math.min(stops.length - 1, i0 + 1);
  return mixRgb(stops[i0], stops[i1], u - i0);
}

/** Parse optional spatial `zones` report into RGB triples, or null when absent. */
function parseZones(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const edge = Array.isArray(raw.edge) && raw.edge.length >= 4
    ? raw.edge.slice(0, 16).map(parseHex)
    : null;
  const left = typeof raw.left === 'string' ? parseHex(raw.left) : null;
  const centre = typeof raw.centre === 'string' ? parseHex(raw.centre) : null;
  const right = typeof raw.right === 'string' ? parseHex(raw.right) : null;
  const top = typeof raw.top === 'string' ? parseHex(raw.top) : null;
  const bottom = typeof raw.bottom === 'string' ? parseHex(raw.bottom) : null;
  if (!left && !centre && !right && !top && !bottom && !edge) return null;
  const fallback = centre ?? left ?? right ?? top ?? bottom ?? edge[0] ?? [0, 0, 0];
  return {
    left: left ?? fallback,
    centre: centre ?? fallback,
    right: right ?? fallback,
    top: top ?? fallback,
    bottom: bottom ?? fallback,
    edge: edge ?? [left ?? fallback, top ?? fallback, right ?? fallback, right ?? fallback, bottom ?? fallback, bottom ?? fallback, left ?? fallback, left ?? fallback],
  };
}

/**
 * Resolve one fixture/cell's RGB colour from sampled spatial plate zones
 * (PLAN 63-4), or null when zones are unavailable/disabled so callers fall back
 * to layer palette distribution.
 *
 * Edge ring layout (8 sectors clockwise from top-left):
 *   0:TL, 1:T, 2:TR, 3:R, 4:BR, 5:B, 6:BL, 7:L
 */
function zoneColorFor(zones, group, fixtureIdx, cellIdx, totalCells) {
  if (!zones) return null;
  const z = group.zone && group.zone !== 'auto' ? group.zone : null;
  const e = zones.edge;
  const leftArc = e.length >= 8 ? [e[6], e[7], e[0]] : [zones.bottom, zones.left, zones.top];
  const rightArc = e.length >= 8 ? [e[4], e[3], e[2]] : [zones.bottom, zones.right, zones.top];

  if (z === 'left' || z === 'centre' || z === 'right' || z === 'top' || z === 'bottom') {
    return zones[z];
  }
  if (z === 'edge-left') {
    const t = group.cells > 1 ? cellIdx / (group.cells - 1) : (group.count > 1 ? fixtureIdx / (group.count - 1) : 0.5);
    return sampleArc(leftArc, t);
  }
  if (z === 'edge-right') {
    const t = group.cells > 1 ? cellIdx / (group.cells - 1) : (group.count > 1 ? fixtureIdx / (group.count - 1) : 0.5);
    return sampleArc(rightArc, t);
  }
  if (z === 'edge') {
    const pos = group.role === 'bar'
      ? (fixtureIdx * group.cells + cellIdx) / Math.max(1, totalCells)
      : fixtureIdx / Math.max(1, group.count);
    return samplePalette(e, pos);
  }

  // Automatic spatial mapping by role so clubs get stage-matched colour with zero extra patching.
  if (group.role === 'bar') {
    if (group.count === 2) {
      const arc = fixtureIdx === 0 ? leftArc : rightArc;
      const t = group.cells > 1 ? cellIdx / (group.cells - 1) : 0.5;
      return sampleArc(arc, t);
    }
    return samplePalette(e, (fixtureIdx * group.cells + cellIdx) / Math.max(1, totalCells));
  }
  if (group.role === 'wash') {
    if (group.count >= 3) return sampleArc([zones.left, zones.centre, zones.right], fixtureIdx / (group.count - 1));
    if (group.count === 2) return fixtureIdx === 0 ? zones.left : zones.right;
    return zones.centre;
  }
  if (group.role === 'mover') {
    const side = (fixtureIdx % 2 === 0) ? zones.left : zones.right;
    return mixRgb(side, zones.top, 0.35);
  }
  if (group.role === 'accent') {
    if (group.count === 2) return fixtureIdx === 0 ? zones.left : zones.right;
    return zones.centre;
  }
  return null;
}

/** Sample a continuous loop across the plate's colour palette at position `u` (0..1). */
function samplePalette(rgbs, u) {
  const n = rgbs.length;
  if (n === 0) return [0, 0, 0];
  if (n === 1) return rgbs[0];
  const pos = (((u % 1) + 1) % 1) * n;
  const i0 = Math.floor(pos) % n;
  const i1 = (i0 + 1) % n;
  return mixRgb(rgbs[i0], rgbs[i1], pos - Math.floor(pos));
}

/** Apply per-group dimmer curve (`square` perceptual curve) and warm/cool white-balance tint. */
function applyGroupCalibration(r, g, b, rawGain, group) {
  const gain = group.dimmerCurve === 'square' ? rawGain * rawGain : rawGain;
  const wb = group.whiteBalance || 0;
  if (wb === 0) return { r: r * gain, g: g * gain, b: b * gain, gain };
  // Warm (< 0) nudges toward 2700K tungsten; Cool (> 0) nudges toward 6500K daylight.
  const rScale = wb < 0 ? 1 + (-wb) * 0.12 : 1 - wb * 0.22;
  const gScale = wb < 0 ? 1 - (-wb) * 0.06 : 1 - wb * 0.04;
  const bScale = wb < 0 ? 1 - (-wb) * 0.28 : 1 + wb * 0.12;
  return {
    r: clamp(r * rScale, 0, 255) * gain,
    g: clamp(g * gScale, 0, 255) * gain,
    b: clamp(b * bScale, 0, 255) * gain,
    gain,
  };
}

/** Move `current` toward `target` by at most `maxStep`. */
function rampToward(current, target, maxStep) {
  if (current === null || current === undefined || maxStep >= 1) return target;
  const diff = target - current;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

/**
 * Advance stateful envelopes, Flash Limit window, and mover/bar phases by `dt`
 * seconds. Returns a new state object (never mutating caller input when used
 * functionally; `createLightsEngine()` reuses the returned object each tick).
 */
function advanceMemory(prev, rig, input, dtSec) {
  const dt = Number.isFinite(dtSec) && dtSec > 0 ? Math.min(dtSec, 0.25) : 0;
  const timeMs = (prev.timeMs ?? 0) + dt * 1000;
  const sound = input?.sound && typeof input.sound === 'object' ? input.sound : null;
  const motion = input?.motion && typeof input.motion === 'object' ? input.motion : null;
  const bpm = typeof input?.bpm === 'number' && Number.isFinite(input.bpm) ? clamp(input.bpm, 0, 400) : 0;
  const targetMaster = input?.blackout ? 0 : unit(input?.master, 0);
  const fadeStep = rig.fadeMs > 0 && dt > 0 ? (dt * 1000) / rig.fadeMs : 1;
  const smoothMaster = rampToward(prev.smoothMaster, targetMaster, fadeStep);
  const smoothCeiling = rampToward(prev.smoothCeiling, rig.ceiling, fadeStep);
  const master = smoothMaster;
  const energy = rig.energy;

  const kick = unit(sound?.kick, 0);
  const bass = unit(sound?.bass, 0);
  const snare = unit(sound?.snare, 0);
  const level = unit(sound?.level, 0);
  const rawSpeed = motion && Number.isFinite(motion.speed) ? clamp(motion.speed, 0, 4) : 0;
  const turning = motion && Number.isFinite(motion.turning) ? clamp(motion.turning, -2, 2) : 0;
  const driftX = motion && Number.isFinite(motion.driftX) ? clamp(motion.driftX, -2, 2) : 0;

  // Smooth audio level, bass, and fluid speed so zoom and mover sweeps breathe musically without jitter.
  const alpha = dt > 0 ? 1 - Math.exp(-dt * 7) : 1;
  const smoothSpeed = (prev.smoothSpeed ?? 0) + (rawSpeed - (prev.smoothSpeed ?? 0)) * alpha;
  const smoothLevel = (prev.smoothLevel ?? 0) + (level - (prev.smoothLevel ?? 0)) * alpha;
  const smoothBass = (prev.smoothBass ?? 0) + (Math.max(bass, kick) - (prev.smoothBass ?? 0)) * alpha;
  const soundActive = smoothLevel > 0.04 || smoothBass > 0.04 || bpm > 0;

  // Mover oscillation glides smoothly with tempo (1 cycle per 2–4 bars) so beams feel liquid, never frantic.
  const tempoRadPerSec = bpm > 0 ? (bpm / 60) * Math.PI * 0.22 : 0.28;
  const motionBoost = 1 + smoothSpeed * 0.25 + Math.abs(turning) * 0.15;
  const rateScale = 0.25 + 0.75 * energy;
  const panPhase = (prev.panPhase ?? 0) + dt * tempoRadPerSec * motionBoost * rateScale;
  const tiltPhase = (prev.tiltPhase ?? 0) + dt * tempoRadPerSec * 0.618 * motionBoost * rateScale;
  const barPhase = (prev.barPhase ?? 0) + dt * (0.25 + smoothSpeed * 0.4 + driftX * 0.3) * (0.3 + 0.7 * energy);

  // Decay each accent envelope (~140 ms) and the musical beat pulse (~200 ms).
  const decay = dt > 0 ? Math.exp(-dt / 0.14) : 1;
  let beatPulse = (prev.beatPulse ?? 0) * (dt > 0 ? Math.exp(-dt / 0.2) : 1);
  if (beatPulse < 0.004) beatPulse = 0;
  const prevEnvs = prev.accentEnvs ?? { beat: 0, kick: 0, snare: 0, any: prev.accentEnv ?? 0 };
  const accentEnvs = {
    beat: (prevEnvs.beat ?? 0) * decay,
    kick: (prevEnvs.kick ?? 0) * decay,
    snare: (prevEnvs.snare ?? 0) * decay,
    any: (prevEnvs.any ?? 0) * decay,
  };
  for (const k of Object.keys(accentEnvs)) {
    if (accentEnvs[k] < 0.004) accentEnvs[k] = 0;
  }

  // Keep only flash timestamps inside the sliding 1-second Flash Limit window.
  // Sharing one window across all accent triggers guarantees two accent groups
  // (e.g. kick blinders + snare strobes) cannot alternate to exceed 3 Hz in the room.
  const flashTimes = Array.isArray(prev.flashTimes)
    ? prev.flashTimes.filter((t) => timeMs - t < FLASH_WINDOW_MS)
    : [];

  // Detect rising kick/snare hits or explicit frame-accurate `beat` pulses.
  const kickHit = kick >= 0.55 && kick - (prev.prevKick ?? 0) >= 0.12 ? kick : 0;
  const snareHit = snare >= 0.55 && snare - (prev.prevSnare ?? 0) >= 0.12 ? snare : 0;
  const beatHit = input?.beat ? 1 : 0;
  const hitStrength = Math.max(beatHit, kickHit, snareHit);

  let beatCount = prev.beatCount ?? 0;
  if (master > 0 && (beatHit > 0 || kickHit > 0)) {
    beatCount += 1;
    beatPulse = Math.max(beatPulse, clamp(Math.max(beatHit, kickHit) * (0.4 + 0.6 * energy), 0, 1));
  }

  if (master > 0 && energy > 0.05 && hitStrength > 0) {
    const lastFlash = flashTimes.length ? flashTimes[flashTimes.length - 1] : -Infinity;
    const withinLimit = !rig.flashLimit
      || (flashTimes.length < FLASH_LIMIT_HZ && (timeMs - lastFlash) >= FLASH_MIN_INTERVAL_MS);
    if (withinLimit) {
      if (beatHit > 0) accentEnvs.beat = Math.max(accentEnvs.beat, clamp(beatHit * energy, 0, 1));
      if (kickHit > 0) accentEnvs.kick = Math.max(accentEnvs.kick, clamp(kickHit * energy, 0, 1));
      if (snareHit > 0) accentEnvs.snare = Math.max(accentEnvs.snare, clamp(snareHit * energy, 0, 1));
      accentEnvs.any = Math.max(accentEnvs.any, clamp(hitStrength * energy, 0, 1));
      flashTimes.push(timeMs);
    }
  }
  if (master === 0) {
    accentEnvs.beat = 0;
    accentEnvs.kick = 0;
    accentEnvs.snare = 0;
    accentEnvs.any = 0;
    beatPulse = 0;
  }

  return {
    timeMs,
    panPhase,
    tiltPhase,
    barPhase,
    beatCount,
    beatPulse,
    smoothSpeed,
    smoothLevel,
    smoothBass,
    smoothMaster,
    smoothCeiling,
    soundActive,
    accentEnv: accentEnvs.any,
    accentEnvs,
    prevKick: kick,
    prevSnare: snare,
    moverPos: prev.moverPos && typeof prev.moverPos === 'object' ? { ...prev.moverPos } : {},
    flashTimes,
  };
}

/** Write a 16-bit normalized value (0..1) into coarse (`pan`/`tilt`) and fine (`panFine`/`tiltFine`) bytes. */
function split16(norm) {
  const v = clamp(Math.round(clamp(norm, 0, 1) * 65535), 0, 65535);
  return { coarse: (v >> 8) & 0xff, fine: v & 0xff };
}

/** Write one fixture's slots into `frame` starting at 0-based `base`, stopping cleanly at 512. */
function writeSlots(frame, base, slots, values) {
  if (base < 0 || base + slots.length > ENGINE_UNIVERSE_SIZE) return false;
  for (let c = 0; c < slots.length; c++) {
    const { kind, value } = slots[c];
    if (kind === 'skip') continue;
    if (kind === 'fixed') {
      frame[base + c] = value;
      continue;
    }
    frame[base + c] = byte(values[kind] ?? 0);
  }
  return true;
}

/**
 * Pure multi-fixture DMX frame synthesizer (PLAN 63-2).
 *
 * Takes `(rig, state, dt, memory?)` and returns `{ universes, memory }`, where
 * `universes` is a `Map<number, Uint8Array>` containing one 512-channel DMX
 * frame per universe referenced by `rig.fixtures`.
 *
 * `state` fields:
 * - `layers`: `Array<{ colour: string, fill?: number }>`
 * - `master`: `0..1` (0 on blackout)
 * - `blackout`: optional boolean (forces `master = 0`, while `hold` fixtures keep holding)
 * - `sound`: optional `{ level, kick, bass, snare, hats, note }`
 * - `motion`: optional `{ speed, turning, driftX, driftY }`
 * - `bpm`: optional tempo in BPM
 * - `beat`: optional boolean for an immediate beat pulse
 * - `locating`: optional boolean (whole rig or filtered by `locateGroupId`)
 * - `locateGroupId`: optional fixture group `id` to isolate Locate flashes at load-in
 */
export function synthesizeFrames(rawRig, state = {}, dt = 0, prevMemory = null) {
  const rig = normalizeRig(rawRig);
  const mem = advanceMemory(prevMemory ?? createEngineState(), rig, state, dt);
  const universes = new Map();

  const frameFor = (u) => {
    let f = universes.get(u);
    if (!f) { f = new Uint8Array(ENGINE_UNIVERSE_SIZE); universes.set(u, f); }
    return f;
  };

  const layers = Array.isArray(state?.layers) && state.layers.length
    ? state.layers
    : [{ colour: '#000000', fill: 0 }];
  const rgbs = layers.map((l) => parseHex(l?.colour));
  const zones = rig.spatial ? parseZones(state?.zones) : null;
  const blackout = mem.smoothMaster === 0 && (Boolean(state?.blackout) || unit(state?.master, 0) === 0);
  const master = mem.smoothMaster;
  const effCeiling = mem.smoothCeiling;
  const locatingAll = Boolean(state?.locating) && !state?.locateGroupId;
  const locateId = state?.locating && typeof state?.locateGroupId === 'string' ? state.locateGroupId : null;
  const driftX = state?.motion && Number.isFinite(state.motion.driftX) ? clamp(state.motion.driftX, -1, 1) : 0;
  const driftY = state?.motion && Number.isFinite(state.motion.driftY) ? clamp(state.motion.driftY, -1, 1) : 0;

  for (const group of rig.fixtures) {
    const frame = frameFor(group.universe);
    const slotKinds = new Set(group.slots.map((s) => s.kind));
    const hasColor = [...slotKinds].some((k) => COLOR_SLOTS.has(k));
    const isLocating = locatingAll || (locateId !== null && locateId === group.id);
    const groupCap = effCeiling * group.ceiling;

    if (group.role === 'hold') {
      // Hold fixtures (hazer, house bar lights, utility channels) survive blackout
      // and ignore Rig Ceiling so dimming or killing the show never shuts off the room's haze.
      for (let f = 0; f < group.count; f++) {
        const base = group.start - 1 + f * group.stride;
        if (base < 0 || base + group.slots.length > ENGINE_UNIVERSE_SIZE) break;
        const holdByte = byte(group.hold * 255);
        for (let c = 0; c < group.slots.length; c++) {
          const { kind, value } = group.slots[c];
          if (kind === 'skip') continue;
          if (kind === 'fixed') { frame[base + c] = value; continue; }
          frame[base + c] = group.holdValues && group.holdValues[c] !== undefined
            ? group.holdValues[c]
            : holdByte;
        }
      }
      continue;
    }

    if (group.role === 'bar') {
      const totalCells = Math.max(1, group.count * group.cells);
      const cellLen = group.slots.length;
      for (let f = 0; f < group.count; f++) {
        const fixtureBase = group.start - 1 + f * group.stride;
        if (fixtureBase < 0 || fixtureBase + cellLen * group.cells > ENGINE_UNIVERSE_SIZE) break;
        for (let cell = 0; cell < group.cells; cell++) {
          const idx = f * group.cells + cell;
          const base = fixtureBase + cell * cellLen;
          if (isLocating) {
            const cols = colourChannels(128, 128, 128, slotKinds);
            writeSlots(frame, base, group.slots, { ...cols, shutter: group.shutterOpen });
            continue;
          }
          // Spread the plate's spatial edge or palette across cells with a dynamic chase wave and bass breathing so strips frame the screen visibly.
          const u = (idx / totalCells) + mem.barPhase * 0.25;
          const wave = 0.55 + 0.45 * Math.sin(idx * 0.85 + mem.barPhase * 2.4);
          const breathe = mem.soundActive ? (0.45 + 0.35 * mem.smoothBass + 0.25 * mem.beatPulse) : 1;
          const gain = master * groupCap * (1 - 0.35 * rig.energy + 0.35 * rig.energy * wave) * (1 - 0.5 * rig.energy + 0.5 * rig.energy * breathe);
          const [r, g, b] = zoneColorFor(zones, group, f, cell, totalCells) ?? samplePalette(rgbs, u);
          const cal = applyGroupCalibration(r, g, b, gain, group);
          const cols = colourChannels(cal.r, cal.g, cal.b, slotKinds, rig.vivid);
          writeSlots(frame, base, group.slots, {
            ...cols,
            d: hasColor ? cols.d : byte(255 * cal.gain),
            shutter: group.shutterOpen,
          });
        }
      }
      continue;
    }

    if (group.role === 'accent') {
      // Read the envelope matching this group's trigger (`beat`, `kick`, `snare`, or `any`).
      const triggerEnv = mem.accentEnvs?.[group.trigger] ?? mem.accentEnv;
      // The master scales an accent like every other role (review 2026-12-27, B2). It did not:
      // `blackout` is only true once the fade has reached 0, so through a 1.5 s blackout fade
      // every kick still fired the blinders at full while the wash beside them dimmed.
      const env = isLocating ? 0.5 : (blackout ? 0 : triggerEnv);
      const gain = isLocating ? 0.5 : env * master * groupCap;
      for (let f = 0; f < group.count; f++) {
        const base = group.start - 1 + f * group.stride;
        const [r, g, b] = isLocating ? [255, 255, 255] : (zoneColorFor(zones, group, f, 0, group.count) ?? rgbs[f % rgbs.length]);
        const cal = isLocating ? { r: r * gain, g: g * gain, b: b * gain, gain } : applyGroupCalibration(r, g, b, gain, group);
        const cols = colourChannels(cal.r, cal.g, cal.b, slotKinds, !isLocating && rig.vivid);
        const vals = {
          ...cols,
          d: hasColor ? cols.d : byte(255 * cal.gain),
          // Under Flash Limit, never send a hardware strobe value on the shutter channel.
          shutter: group.shutterOpen,
        };
        if (!writeSlots(frame, base, group.slots, vals)) break;
      }
      continue;
    }

    if (group.role === 'mover') {
      const [panMin, panMax] = group.panBounds;
      const [tiltMin, tiltMax] = group.tiltBounds;
      const panCenter = (panMin + panMax) * 0.5;
      const tiltCenter = (tiltMin + tiltMax) * 0.5;
      const panHalf = (panMax - panMin) * 0.5;
      const tiltHalf = (tiltMax - tiltMin) * 0.5;
      // Scale sweep travel by energy so calm looks hover softly inside the safe box.
      const travel = isLocating ? 0 : (0.18 + 0.82 * rig.energy);
      // Zoom punches wider on kicks and loud drops, tightening back to crisp beams in quiet sections.
      const zoomNorm = isLocating
        ? 0.5
        : clamp(0.25 + 0.4 * mem.smoothBass + 0.25 * mem.beatPulse + 0.15 * Math.min(1, mem.smoothSpeed), 0, 1);
      // Cycle musical formations every 4 bars (16 beats) or slowly via panPhase when no tempo is present.
      const phrase = mem.beatCount > 0 ? Math.floor(mem.beatCount / 16) : Math.floor(mem.panPhase / (Math.PI * 4));
      const formation = ((phrase % 4) + 4) % 4;
      const colorShift = mem.beatCount > 0 ? Math.floor(mem.beatCount / 4) : 0;

      for (let f = 0; f < group.count; f++) {
        const base = group.start - 1 + f * group.stride;
        // Pair index gives symmetrical L/R phase for `mirrorPair` (pairs 0-1, 2-3, ...).
        const pairIdx = group.mirrorPair ? Math.floor(f / 2) : f;
        const pairCount = Math.max(1, group.mirrorPair ? Math.ceil(group.count / 2) : group.count);
        const slotSpread = pairCount > 1 ? (pairIdx / (pairCount - 1)) * 2 - 1 : 0;
        const phaseOffset = pairIdx * 0.85;

        let rawPan = 0;
        let rawTilt = 0;
        if (formation === 0) {
          // Wide fan out with rhythmic tilt lift on beats.
          rawPan = slotSpread * 0.6 + Math.sin(mem.panPhase + phaseOffset) * 0.4 + driftX * 0.15;
          rawTilt = Math.cos(mem.tiltPhase + phaseOffset * 0.6) * 0.65 + mem.beatPulse * 0.35 + driftY * 0.15;
        } else if (formation === 1) {
          // Criss-cross X sweep: beams cross stage-centre and breathe with bass.
          rawPan = -slotSpread * 0.55 + Math.sin(mem.panPhase * 1.25 + phaseOffset) * 0.45;
          rawTilt = Math.sin(mem.panPhase + phaseOffset * 0.5) * 0.7 + mem.smoothBass * 0.3;
        } else if (formation === 2) {
          // Traveling liquid wave across the truss (pairIdx keeps mirrorPair strictly symmetric).
          rawPan = Math.sin(mem.panPhase * 1.35 + pairIdx * 0.7) * 0.85 + driftX * 0.15;
          rawTilt = Math.cos(mem.tiltPhase * 1.2 + pairIdx * 0.7) * 0.85 + driftY * 0.15;
        } else {
          // Tight center cone that opens wide on beat kicks.
          const open = 0.25 + 0.75 * Math.max(mem.beatPulse, mem.smoothBass);
          rawPan = Math.sin(mem.panPhase + phaseOffset) * open;
          rawTilt = -0.35 + open * 0.95 + Math.cos(mem.tiltPhase + phaseOffset) * 0.25;
        }

        let targetPan = clamp(panCenter + clamp(rawPan, -1, 1) * panHalf * travel, panMin, panMax);
        let targetTilt = clamp(tiltCenter + clamp(rawTilt, -1, 1) * tiltHalf * travel, tiltMin, tiltMax);

        if (group.mirrorPair && (f % 2 === 1)) {
          targetPan = clamp(panMin + panMax - targetPan, panMin, panMax);
        }
        if (group.invertPan) targetPan = clamp(panMin + panMax - targetPan, panMin, panMax);
        if (group.invertTilt) targetTilt = clamp(tiltMin + tiltMax - targetTilt, tiltMin, tiltMax);

        // Smooth slew onto target pan/tilt so formation changes and beat lifts glide like liquid instead of whipping.
        const posKey = `${group.id}:${f}`;
        const prevPos = mem.moverPos?.[posKey];
        const slewRate = 1.4 + 3.2 * rig.energy;
        const slew = dt > 0 && !isLocating && prevPos ? 1 - Math.exp(-Math.min(dt, 0.25) * slewRate) : 1;
        const panNorm = clamp(prevPos ? prevPos.pan + (targetPan - prevPos.pan) * slew : targetPan, panMin, panMax);
        const tiltNorm = clamp(prevPos ? prevPos.tilt + (targetTilt - prevPos.tilt) * slew : targetTilt, tiltMin, tiltMax);
        if (mem.moverPos) mem.moverPos[posKey] = { pan: panNorm, tilt: tiltNorm };

        const pan16 = split16(panNorm);
        const tilt16 = split16(tiltNorm);
        // Gentle musical dimmer breathing when sound is present so beams frame the wall without strobing.
        const pairPulse = (f % 2 === 0) ? (0.6 + 0.4 * Math.max(mem.smoothBass, mem.beatPulse)) : (0.7 + 0.3 * mem.smoothLevel);
        const dyn = mem.soundActive ? (1 - 0.45 * rig.energy + 0.45 * rig.energy * pairPulse) : 1;
        const gain = isLocating ? 0.5 : master * groupCap * dyn;
        const [r, g, b] = isLocating
          ? [255, 255, 255]
          : (zoneColorFor(zones, group, f, 0, group.count) ?? rgbs[(pairIdx + colorShift) % rgbs.length]);
        const cal = isLocating ? { r: r * gain, g: g * gain, b: b * gain, gain } : applyGroupCalibration(r, g, b, gain, group);
        const cols = colourChannels(cal.r, cal.g, cal.b, slotKinds, !isLocating && rig.vivid);

        const vals = {
          ...cols,
          d: hasColor ? cols.d : byte(255 * cal.gain),
          pan: pan16.coarse,
          panFine: pan16.fine,
          tilt: tilt16.coarse,
          tiltFine: tilt16.fine,
          zoom: byte(zoomNorm * 255),
          // Keep shutter open and dim via `d`/colour to avoid mechanical shutter clatter on quiet songs.
          shutter: group.shutterOpen,
        };
        if (!writeSlots(frame, base, group.slots, vals)) break;
      }
      continue;
    }

    // Default role: `wash` (pars, floods, wall washes).
    // Exact parity with legacy `buildUniverse`: round-robin layers, master * ceiling gain.
    for (let f = 0; f < group.count; f++) {
      const base = group.start - 1 + f * group.stride;
      const gain = isLocating ? 0.5 : master * groupCap;
      const [r, g, b] = isLocating
        ? [255, 255, 255]
        : (zoneColorFor(zones, group, f, 0, group.count) ?? rgbs[f % rgbs.length]);
      const cal = isLocating ? { r: r * gain, g: g * gain, b: b * gain, gain } : applyGroupCalibration(r, g, b, gain, group);
      const cols = colourChannels(cal.r, cal.g, cal.b, slotKinds, !isLocating && rig.vivid);
      const vals = {
        ...cols,
        d: hasColor ? cols.d : byte(255 * cal.gain),
        shutter: group.shutterOpen,
      };
      if (!writeSlots(frame, base, group.slots, vals)) break;
    }
  }

  return { universes, memory: mem };
}

/**
 * Stateful wrapper around `synthesizeFrames` for the show server's Art-Net
 * tick loop (`server/artnet.js`). Holds `memory`, latches incoming `beat()`
 * pulses until the next synthesized frame, and exposes `reset()` for clean
 * restarts.
 */
export function createLightsEngine() {
  let memory = createEngineState();
  let pendingBeat = false;

  return {
    beat() { pendingBeat = true; },
    step(rig, state = {}, dt = 1 / 30) {
      const beat = Boolean(state?.beat || pendingBeat);
      pendingBeat = false;
      const result = synthesizeFrames(rig, { ...state, beat }, dt, memory);
      memory = result.memory;
      return result.universes;
    },
    memory: () => memory,
    reset() {
      memory = createEngineState();
      pendingBeat = false;
    },
  };
}
