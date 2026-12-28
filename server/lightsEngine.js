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

/**
 * Channel slot tokens supported in a fixture group's `slots` array.
 * `fixed` may also be written as `fixed:<0..255>` (e.g. `fixed:255`) for
 * compact inline constants such as lamp-on or macro-disable channels.
 */
export const LIGHTS_SLOTS = [
  'd', 'r', 'g', 'b', 'w', 'a', 'uv',
  'pan', 'panFine', 'tilt', 'tiltFine',
  'zoom', 'shutter', 'fixed', 'skip',
];

/** Default global brightness cap so house lights frame the projected plate rather than washing it out. */
export const ENGINE_DEFAULT_CEILING = 0.75;
/** Default audio/motion reactivity (0 = calm colour wash, 1 = full beat accents and mover sweeps). */
export const ENGINE_DEFAULT_ENERGY = 0.65;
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

const COLOR_SLOTS = new Set(['r', 'g', 'b', 'w', 'a', 'uv']);
const SLOT_SET = new Set(LIGHTS_SLOTS);
const ROLE_SET = new Set(LIGHTS_ROLES);
const TRIGGER_SET = new Set(['beat', 'kick', 'snare', 'any']);

/**
 * Reference Capture 2026 Student Edition small-club rig (docs/plan/63-club-lights.md).
 * Art-Net Universe 0, Ch 1–120: 6 RGBW wash pars, 2 six-cell RGBW pixel bars,
 * 4 eleven-channel moving heads (mirrored L/R inside safe pan/tilt bounds),
 * 2 single-channel blinders, and 1 two-channel hazer held at 30%.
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
      hold: 0.3,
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
  const rawSlots = Array.isArray(raw.slots)
    ? raw.slots
    : (typeof raw.order === 'string' && LEGACY_ORDERS[raw.order.toLowerCase()]) || LEGACY_ORDERS.rgbw;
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
    hold: unit(raw.hold, 0.3),
    holdValues,
    panBounds: normalizeBounds(raw.panBounds, [0.25, 0.75]),
    tiltBounds: normalizeBounds(raw.tiltBounds, [0.25, 0.75]),
    mirrorPair: Boolean(raw.mirrorPair),
    invertPan: Boolean(raw.invertPan),
    invertTilt: Boolean(raw.invertTilt),
    trigger: TRIGGER_SET.has(raw.trigger) ? raw.trigger : 'any',
    zone: typeof raw.zone === 'string' ? raw.zone : null,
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
    fixtures,
  };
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
    smoothSpeed: 0,
    smoothLevel: 0,
    accentEnv: 0,
    accentEnvs: { beat: 0, kick: 0, snare: 0, any: 0 },
    prevKick: 0,
    prevSnare: 0,
    /** Timestamps (in engine `timeMs`) of accent flash onsets in the recent 1 s window. */
    flashTimes: [],
  };
}

/**
 * Decompose an RGB triple (already scaled 0..255) into multi-chip colour slots
 * (`r`, `g`, `b`, `w`, `a`, `uv`, `d`).
 *
 * White extraction matches `buildUniverse` verbatim so RGBW washes stay at the
 * same perceived brightness instead of adding a fourth lamp's worth of white on
 * top. Amber pulls warm red+green overlap (only when warmer than blue) and UV
 * pulls deep violet/blue content (when green is low).
 */
function colourChannels(rIn, gIn, bIn, slotKinds) {
  const r0 = byte(rIn);
  const g0 = byte(gIn);
  const b0 = byte(bIn);
  const hasW = slotKinds.has('w');
  const hasA = slotKinds.has('a');
  const hasUv = slotKinds.has('uv');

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

  return { r, g, b, w, a, uv, d: Math.max(r0, g0, b0) };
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
  const master = input?.blackout ? 0 : unit(input?.master, 0);
  const energy = rig.energy;

  const kick = unit(sound?.kick, 0);
  const snare = unit(sound?.snare, 0);
  const level = unit(sound?.level, 0);
  const rawSpeed = motion && Number.isFinite(motion.speed) ? clamp(motion.speed, 0, 4) : 0;
  const turning = motion && Number.isFinite(motion.turning) ? clamp(motion.turning, -2, 2) : 0;
  const driftX = motion && Number.isFinite(motion.driftX) ? clamp(motion.driftX, -2, 2) : 0;

  // Smooth audio level and fluid speed so zoom and mover sweeps never jitter on noisy frames.
  const alpha = dt > 0 ? 1 - Math.exp(-dt * 6) : 1;
  const smoothSpeed = (prev.smoothSpeed ?? 0) + (rawSpeed - (prev.smoothSpeed ?? 0)) * alpha;
  const smoothLevel = (prev.smoothLevel ?? 0) + (level - (prev.smoothLevel ?? 0)) * alpha;

  // Mover oscillation rate follows tempo when a beat clock is running, else a gentle room drift.
  const tempoRadPerSec = bpm > 0 ? (bpm / 60) * Math.PI * 0.25 : 0.35;
  const motionBoost = 1 + smoothSpeed * 0.35 + Math.abs(turning) * 0.25;
  const rateScale = 0.25 + 0.75 * energy;
  const panPhase = (prev.panPhase ?? 0) + dt * tempoRadPerSec * motionBoost * rateScale;
  // Slightly incommensurate ratio (0.618) so movers trace an organic figure-8 rather than a mechanical line.
  const tiltPhase = (prev.tiltPhase ?? 0) + dt * tempoRadPerSec * 0.618 * motionBoost * rateScale;
  const barPhase = (prev.barPhase ?? 0) + dt * (0.2 + smoothSpeed * 0.5 + driftX * 0.4) * (0.3 + 0.7 * energy);

  // Decay each accent envelope smoothly (~140 ms time constant).
  const decay = dt > 0 ? Math.exp(-dt / 0.14) : 1;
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
  }

  return {
    timeMs,
    panPhase,
    tiltPhase,
    barPhase,
    smoothSpeed,
    smoothLevel,
    accentEnv: accentEnvs.any,
    accentEnvs,
    prevKick: kick,
    prevSnare: snare,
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
  const blackout = Boolean(state?.blackout) || unit(state?.master, 0) === 0;
  const master = blackout ? 0 : unit(state?.master, 0);
  const locatingAll = Boolean(state?.locating) && !state?.locateGroupId;
  const locateId = state?.locating && typeof state?.locateGroupId === 'string' ? state.locateGroupId : null;
  const driftX = state?.motion && Number.isFinite(state.motion.driftX) ? clamp(state.motion.driftX, -1, 1) : 0;
  const driftY = state?.motion && Number.isFinite(state.motion.driftY) ? clamp(state.motion.driftY, -1, 1) : 0;

  for (const group of rig.fixtures) {
    const frame = frameFor(group.universe);
    const slotKinds = new Set(group.slots.map((s) => s.kind));
    const hasColor = [...slotKinds].some((k) => COLOR_SLOTS.has(k));
    const isLocating = locatingAll || (locateId !== null && locateId === group.id);
    const groupCap = rig.ceiling * group.ceiling;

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
          // Spread the plate's palette across cells with a subtle flowing wave so flanking strips breathe with the dye.
          const u = (idx / totalCells) + mem.barPhase * 0.25;
          const wave = 0.78 + 0.22 * Math.sin(idx * 0.85 + mem.barPhase * 2);
          const gain = master * groupCap * (1 - 0.2 * rig.energy + 0.2 * rig.energy * wave);
          const [r, g, b] = samplePalette(rgbs, u);
          const cols = colourChannels(r * gain, g * gain, b * gain, slotKinds);
          writeSlots(frame, base, group.slots, {
            ...cols,
            d: hasColor ? cols.d : byte(255 * gain),
            shutter: group.shutterOpen,
          });
        }
      }
      continue;
    }

    if (group.role === 'accent') {
      // Read the envelope matching this group's trigger (`beat`, `kick`, `snare`, or `any`).
      const triggerEnv = mem.accentEnvs?.[group.trigger] ?? mem.accentEnv;
      const env = isLocating ? 0.5 : (blackout ? 0 : triggerEnv);
      const gain = isLocating ? 0.5 : env * groupCap;
      for (let f = 0; f < group.count; f++) {
        const base = group.start - 1 + f * group.stride;
        const [r, g, b] = isLocating ? [255, 255, 255] : rgbs[f % rgbs.length];
        const cols = colourChannels(r * gain, g * gain, b * gain, slotKinds);
        const vals = {
          ...cols,
          d: hasColor ? cols.d : byte(255 * gain),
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
      const travel = isLocating ? 0 : (0.15 + 0.85 * rig.energy);
      const zoomNorm = isLocating ? 0.5 : clamp(0.35 + 0.45 * mem.smoothLevel + 0.2 * Math.min(1, mem.smoothSpeed), 0, 1);

      for (let f = 0; f < group.count; f++) {
        const base = group.start - 1 + f * group.stride;
        // Pair index gives symmetrical L/R phase for `mirrorPair` (pairs 0-1, 2-3, ...).
        const pairIdx = group.mirrorPair ? Math.floor(f / 2) : f;
        const phaseOffset = pairIdx * 0.9;
        const rawPan = Math.sin(mem.panPhase + phaseOffset) * 0.85 + driftX * 0.15;
        const rawTilt = Math.cos(mem.tiltPhase + phaseOffset * 0.7) * 0.85 + driftY * 0.15;

        let panNorm = clamp(panCenter + clamp(rawPan, -1, 1) * panHalf * travel, panMin, panMax);
        let tiltNorm = clamp(tiltCenter + clamp(rawTilt, -1, 1) * tiltHalf * travel, tiltMin, tiltMax);

        if (group.mirrorPair && (f % 2 === 1)) {
          panNorm = clamp(panMin + panMax - panNorm, panMin, panMax);
        }
        if (group.invertPan) panNorm = clamp(panMin + panMax - panNorm, panMin, panMax);
        if (group.invertTilt) tiltNorm = clamp(tiltMin + tiltMax - tiltNorm, tiltMin, tiltMax);

        const pan16 = split16(panNorm);
        const tilt16 = split16(tiltNorm);
        const gain = isLocating ? 0.5 : master * groupCap;
        const [r, g, b] = isLocating ? [255, 255, 255] : rgbs[f % rgbs.length];
        const cols = colourChannels(r * gain, g * gain, b * gain, slotKinds);

        const vals = {
          ...cols,
          d: hasColor ? cols.d : byte(255 * gain),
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
      const [r, g, b] = isLocating ? [255, 255, 255] : rgbs[f % rgbs.length];
      const cols = colourChannels(r * gain, g * gain, b * gain, slotKinds);
      const vals = {
        ...cols,
        d: hasColor ? cols.d : byte(255 * gain),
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
