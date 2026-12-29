/**
 * ChromaGlass Visual Cartridge v2 Schema & CG-L1 Hardware Mapping Model.
 *
 * Shared across Web, Mac, Phone, and ChromaGlass Lamp CG-L1 (matching
 * `chromaglass-lamp/sdk/cartridgeSchema.mjs` and `daemon/hardwareMap.mjs`).
 *
 * Supports up to 8 control panels and 64 controls per cartridge across all 9
 * native ChromaGlass widget types (`knob`, `slider`, `tilt`, `xy`, `toggle`,
 * `button`, `choice`, `color`, `palette`), named presets, `made` attribution,
 * and 3-layer software-customizable CG-L1 brass hardware bindings.
 */

export const CARTRIDGE_MAX_PANELS = 12;
export const CARTRIDGE_MAX_CONTROLS = 64;
export const CARTRIDGE_MAX_MODULES = 12;
export const CARTRIDGE_MAX_LOOKS = 32;
export const CARTRIDGE_MAX_PRESETS = CARTRIDGE_MAX_LOOKS;
export const CARTRIDGE_MAX_CODE_BYTES = 512 * 1024;

export type CartridgeRenderer = '2d' | 'shader' | 'wgsl' | 'milk';
export type CartridgeControlType =
  | 'knob'
  | 'slider'
  | 'tilt'
  | 'xy'
  | 'toggle'
  | 'button'
  | 'choice'
  | 'color'
  | 'palette';

export type CgL1Slot =
  | 'input.turn'
  | 'music.left'
  | 'music.right'
  | 'music.down'
  | 'music.analog'
  | 'pulse.turn'
  | 'pulse.press'
  | 'drift.turn'
  | 'drift.press'
  | 'visuals.left'
  | 'visuals.right'
  | 'visuals.down'
  | 'visuals.analog';

export const CG_L1_SLOTS: readonly CgL1Slot[] = [
  'input.turn',
  'music.left',
  'music.right',
  'music.down',
  'music.analog',
  'pulse.turn',
  'pulse.press',
  'drift.turn',
  'drift.press',
  'visuals.left',
  'visuals.right',
  'visuals.down',
  'visuals.analog',
];

export const PROTECTED_CG_L1_SLOTS: readonly CgL1Slot[] = [
  'input.turn',
  'music.left',
  'music.right',
  'music.down',
  'music.analog',
];

export type CartridgeControlValue =
  | number
  | boolean
  | string
  | string[]
  | { x: number; y: number; z?: number };

export interface CartridgeControl {
  key: string;
  type: CartridgeControlType;
  label: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  spring?: boolean;
  hasZ?: boolean;
  options?: string[];
  followAlbumArt?: boolean;
  value: CartridgeControlValue;
}

export interface CartridgePanel {
  id: string;
  title: string;
  modules?: string[];
  controls: CartridgeControl[];
}

export interface CartridgeModule {
  id: string;
  name: string;
  renderer: CartridgeRenderer;
  code: string;
}

export interface CartridgeLook {
  id: string;
  name: string;
  module?: string;
  description?: string;
  accent?: string;
  palette?: string[];
  values: Record<string, CartridgeControlValue>;
  hardware?: { 'cg-l1'?: Partial<Record<CgL1Slot, HardwareBinding>> };
}

export type CartridgePreset = CartridgeLook;

export interface CartridgeMixSlot {
  enabled: boolean;
  cartridgeId: string | null;
  lookIndex: number;
  blend: 'screen' | 'add' | 'normal' | 'multiply';
  opacity: number;
  position: 'over' | 'under';
}

export interface HardwareBinding {
  action?: string;
  control?: string;
  axis?: 'x' | 'y' | 'z';
  step?: number;
  invert?: boolean;
  mode?: 'discrete' | 'analog';
}

export interface CartridgeManifest {
  schema: 'chromaglass-cartridge';
  version: number;
  id: string;
  name: string;
  description: string;
  author: string;
  renderer: CartridgeRenderer;
  accent: string;
  palette: string[];
  panels: CartridgePanel[];
  looks: CartridgeLook[];
  presets: CartridgePreset[];
  modules?: Record<string, CartridgeModule>;
  hardware: { 'cg-l1'?: Partial<Record<CgL1Slot, HardwareBinding>> };
  made: { id: string; by: string; version: string; about?: string; terms?: string };
  code: string;
  builtinSample?: boolean;
}

export interface HardwareMapConfig {
  profile: 'living-room' | 'late-night' | 'cartridge-lab';
  allowCartridgeInputMusicRemap: boolean;
  osdEnabled: boolean;
  global: Partial<Record<CgL1Slot, HardwareBinding>>;
  perTarget: Record<string, Partial<Record<CgL1Slot, HardwareBinding>>>;
}

export const SYSTEM_HARDWARE_ACTIONS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'source.step', label: 'Cycle Input Source (LINE · STREAM · MIC)' },
  { id: 'gain.step', label: 'Audio Reactivity (Pulse / Gain)' },
  { id: 'speed.step', label: 'Flow Speed (Drift)' },
  { id: 'lamp.step', label: 'Lamp Brightness (40–100%)' },
  { id: 'night.step', label: 'Night Amber Gel (Off → 1650 K)' },
  { id: 'paramMode.step', label: 'Active Drift Parameter (Lamp/Night/Speed)' },
  { id: 'track.prev', label: 'Music: Previous Track' },
  { id: 'track.next', label: 'Music: Next Track' },
  { id: 'track.toggle', label: 'Music: Play / Pause (or Hold)' },
  { id: 'look.prev', label: 'Visuals: Previous Look' },
  { id: 'look.next', label: 'Visuals: Next Look' },
  { id: 'hold.toggle', label: 'Visuals: Freeze / Hold Toggle' },
  { id: 'preset.prev', label: 'Cartridge: Previous Preset' },
  { id: 'preset.next', label: 'Cartridge: Next Preset' },
  { id: 'idleEmber.toggle', label: 'Toggle Idle Ember Screensaver' },
  { id: 'calmMode.toggle', label: 'Toggle Calm Loops Mode' },
  { id: 'none', label: 'Disabled (Do Nothing)' },
];

export const FACTORY_CG_L1_BINDINGS: Record<CgL1Slot, HardwareBinding> = {
  'input.turn': { action: 'source.step' },
  'music.left': { action: 'track.prev' },
  'music.right': { action: 'track.next' },
  'music.down': { action: 'track.toggle' },
  'music.analog': { action: 'none' },
  'pulse.turn': { action: 'gain.step' },
  'pulse.press': { action: 'none' },
  'drift.turn': { action: 'paramMode.step' },
  'drift.press': { action: 'none' },
  'visuals.left': { action: 'look.prev' },
  'visuals.right': { action: 'look.next' },
  'visuals.down': { action: 'hold.toggle' },
  'visuals.analog': { action: 'none' },
};

const CONTROL_TYPES = new Set<string>([
  'knob', 'slider', 'tilt', 'xy', 'toggle', 'button', 'choice', 'color', 'palette',
]);
const KEY_RE = /^[a-z][a-zA-Z0-9_]{0,31}$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function slugifyCartridgeId(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function defaultHardwareMap(): HardwareMapConfig {
  return {
    profile: 'living-room',
    allowCartridgeInputMusicRemap: false,
    osdEnabled: true,
    global: {},
    perTarget: {},
  };
}

export function resolveCgL1Slot(
  slot: CgL1Slot,
  map: HardwareMapConfig,
  cartridge: CartridgeManifest | null,
): { binding: HardwareBinding; source: 'user-target' | 'user-global' | 'cartridge' | 'profile' | 'factory' } {
  const targetId = cartridge?.id || '';
  const perTarget = targetId ? map.perTarget[targetId]?.[slot] : undefined;
  if (perTarget) return { binding: perTarget, source: 'user-target' };
  const global = map.global[slot];
  if (global) return { binding: global, source: 'user-global' };
  const cartSlot = cartridge?.hardware?.['cg-l1']?.[slot];
  const isProtected = PROTECTED_CG_L1_SLOTS.includes(slot);
  if (cartSlot && (!isProtected || map.allowCartridgeInputMusicRemap)) {
    return { binding: cartSlot, source: 'cartridge' };
  }
  if (map.profile === 'late-night') {
    if (slot === 'pulse.turn') return { binding: { action: 'lamp.step' }, source: 'profile' };
    if (slot === 'drift.turn') return { binding: { action: 'night.step' }, source: 'profile' };
    if (slot === 'visuals.down') return { binding: { action: 'idleEmber.toggle' }, source: 'profile' };
  } else if (map.profile === 'cartridge-lab') {
    if (slot === 'visuals.left') return { binding: { action: 'preset.prev' }, source: 'profile' };
    if (slot === 'visuals.right') return { binding: { action: 'preset.next' }, source: 'profile' };
  }
  return { binding: FACTORY_CG_L1_BINDINGS[slot], source: 'factory' };
}

export function clampCartridgeValue(ctrl: CartridgeControl, raw: unknown): CartridgeControlValue {
  if (ctrl.type === 'knob' || ctrl.type === 'slider') {
    const min = ctrl.min ?? 0;
    const max = ctrl.max ?? 1;
    const n = Number(raw);
    if (!Number.isFinite(n)) return ctrl.value;
    const c = Math.max(min, Math.min(max, n));
    return Math.round(c * 10000) / 10000;
  }
  if (ctrl.type === 'tilt' || ctrl.type === 'xy') {
    const v = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const x = Math.round(Math.max(-1, Math.min(1, Number(v.x) || 0)) * 1000) / 1000;
    const y = Math.round(Math.max(-1, Math.min(1, Number(v.y) || 0)) * 1000) / 1000;
    if (ctrl.type === 'xy' && ctrl.hasZ) {
      const z = Math.round(Math.max(0, Math.min(1, Number.isFinite(Number(v.z)) ? Number(v.z) : 0.5)) * 1000) / 1000;
      return { x, y, z };
    }
    return { x, y };
  }
  if (ctrl.type === 'toggle') return Boolean(raw);
  if (ctrl.type === 'button') return Number(raw) > 0 ? 1 : 0;
  if (ctrl.type === 'choice') {
    const s = String(raw ?? '');
    return ctrl.options?.includes(s) ? s : ctrl.value;
  }
  if (ctrl.type === 'color') {
    const s = String(raw ?? '').trim();
    return HEX_RE.test(s) ? s : ctrl.value;
  }
  if (ctrl.type === 'palette') {
    if (!Array.isArray(raw)) return ctrl.value;
    const cols = raw.map((c) => String(c || '').trim()).filter((c) => HEX_RE.test(c)).slice(0, 5);
    return cols.length >= 2 ? cols : ctrl.value;
  }
  return ctrl.value;
}

export function buildCartridgeDefaults(cart: CartridgeManifest): Record<string, CartridgeControlValue> {
  const out: Record<string, CartridgeControlValue> = {};
  for (const p of cart.panels) {
    for (const c of p.controls) {
      out[c.key] = typeof c.value === 'object' && c.value !== null ? structuredClone(c.value) : c.value;
    }
  }
  return out;
}

export function resolveActiveCartridgeLook(
  cart: CartridgeManifest | null | undefined,
  lookIndex = 0,
): { look: CartridgeLook | null; lookIndex: number; activeModule: string } {
  const looks = cart?.looks?.length ? cart.looks : (cart?.presets || []);
  const idx = looks.length ? (lookIndex >= 0 && lookIndex < looks.length ? lookIndex : 0) : -1;
  const look = idx >= 0 ? looks[idx] : null;
  const modKeys = cart?.modules ? Object.keys(cart.modules) : [];
  const activeModule = (look?.module && modKeys.includes(look.module)) ? look.module : (modKeys[0] || '');
  return { look, lookIndex: idx, activeModule };
}

export function getVisibleCartridgePanels(
  cart: CartridgeManifest | null | undefined,
  activeModule = '',
): CartridgePanel[] {
  const panels = cart?.panels || [];
  if (!activeModule) return panels;
  const scoped = panels.filter((p) => !p.modules?.length || p.modules.includes(activeModule));
  return scoped.length ? scoped : panels;
}

function inferCartridgeRenderer(code: string, hint: unknown): CartridgeRenderer {
  const rawRenderer = String(hint || '').toLowerCase();
  if (rawRenderer === 'shader' || rawRenderer === 'glsl' || /#version\s+300\s+es/.test(code)) return 'shader';
  if (rawRenderer === 'wgsl') return 'wgsl';
  if (rawRenderer === 'milk' || /\[preset\d+\]/i.test(code)) return 'milk';
  return '2d';
}

export function parseCartridgeJson(text: string): { ok: true; cartridge: CartridgeManifest } | { ok: false; error: string } {
  let raw: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Cartridge file must be a JSON object.' };
    }
    raw = parsed as Record<string, unknown>;
  } catch (err) {
    return { ok: false, error: `Could not read JSON: ${err instanceof Error ? err.message : 'invalid syntax'}` };
  }

  const name = String(raw.name || '').trim().slice(0, 64);
  const id = slugifyCartridgeId(String(raw.id || name));
  if (!name) return { ok: false, error: 'Cartridge needs a name.' };
  if (!id || id.length < 2) return { ok: false, error: 'Cartridge needs a valid id.' };

  const enc = new TextEncoder();
  const modules: Record<string, CartridgeModule> = {};
  let totalBytes = 0;
  if (raw.modules && typeof raw.modules === 'object' && !Array.isArray(raw.modules)) {
    const entries = Object.entries(raw.modules as Record<string, unknown>);
    if (entries.length > CARTRIDGE_MAX_MODULES) {
      return { ok: false, error: `At most ${CARTRIDGE_MAX_MODULES} modules are allowed per Cartridge.` };
    }
    for (const [rawModId, rawMod] of entries) {
      const modId = slugifyCartridgeId(rawModId);
      if (!modId || modId.length < 2) return { ok: false, error: `Invalid module id "${rawModId}".` };
      const modObj = typeof rawMod === 'object' && rawMod !== null ? (rawMod as Record<string, unknown>) : null;
      const modCode = typeof rawMod === 'string' ? rawMod.trim() : String(modObj?.code || '').trim();
      if (!modCode) return { ok: false, error: `Module "${modId}" code cannot be empty.` };
      totalBytes += enc.encode(modCode).length;
      modules[modId] = {
        id: modId,
        name: modObj?.name ? String(modObj.name).trim().slice(0, 48) : modId,
        renderer: inferCartridgeRenderer(modCode, modObj?.renderer || modObj?.format || raw.renderer),
        code: modCode,
      };
    }
  }

  const modKeys = Object.keys(modules);
  let code = String(raw.code || '').trim();
  let renderer = inferCartridgeRenderer(code, raw.renderer || raw.format);
  if (modKeys.length > 0 && !code) {
    code = modules[modKeys[0]].code;
    renderer = modules[modKeys[0]].renderer;
  } else if (code) {
    totalBytes += enc.encode(code).length;
  }
  if (!code) return { ok: false, error: 'Cartridge code cannot be empty.' };
  if (totalBytes > CARTRIDGE_MAX_CODE_BYTES) {
    return { ok: false, error: `Cartridge code exceeds the ${Math.round(CARTRIDGE_MAX_CODE_BYTES / 1024)} KB limit.` };
  }

  const rawPanels = Array.isArray(raw.panels) ? raw.panels : [];
  if (rawPanels.length > CARTRIDGE_MAX_PANELS) {
    return { ok: false, error: `At most ${CARTRIDGE_MAX_PANELS} control panels are allowed.` };
  }

  const seenKeys = new Set<string>();
  const panels: CartridgePanel[] = [];
  let totalControls = 0;

  for (let i = 0; i < rawPanels.length; i++) {
    const rp = rawPanels[i] as Record<string, unknown>;
    if (!rp || typeof rp !== 'object') return { ok: false, error: `Panel #${i + 1} is malformed.` };
    const title = String(rp.title || rp.name || `Panel ${i + 1}`).trim().slice(0, 40);
    const pid = slugifyCartridgeId(String(rp.id || title)) || `panel-${i + 1}`;
    const rawCtrls = Array.isArray(rp.controls) ? rp.controls : [];
    const controls: CartridgeControl[] = [];

    for (const entry of rawCtrls) {
      totalControls += 1;
      if (totalControls > CARTRIDGE_MAX_CONTROLS) {
        return { ok: false, error: `At most ${CARTRIDGE_MAX_CONTROLS} controls are allowed across all panels.` };
      }
      const rc = entry as Record<string, unknown>;
      const key = String(rc?.key || '').trim();
      const type = String(rc?.type || 'knob').toLowerCase().trim();
      if (!KEY_RE.test(key)) return { ok: false, error: `Invalid control key "${key}".` };
      if (seenKeys.has(key)) return { ok: false, error: `Duplicate control key "${key}".` };
      if (!CONTROL_TYPES.has(type)) return { ok: false, error: `Unsupported control type "${type}".` };
      seenKeys.add(key);

      const label = String(rc.label || rc.name || key).trim().slice(0, 40);
      const ctrl: CartridgeControl = {
        key,
        type: type as CartridgeControlType,
        label,
        value: 0,
      };
      if (type === 'knob' || type === 'slider') {
        const a = Number.isFinite(Number(rc.min)) ? Number(rc.min) : 0;
        const b = Number.isFinite(Number(rc.max)) ? Number(rc.max) : 1;
        ctrl.min = Math.min(a, b);
        ctrl.max = Math.max(a, b) === ctrl.min ? ctrl.min + 1 : Math.max(a, b);
        if (Number.isFinite(Number(rc.step)) && Number(rc.step) > 0) ctrl.step = Number(rc.step);
        if (typeof rc.unit === 'string' && rc.unit.trim()) ctrl.unit = rc.unit.trim().slice(0, 12);
        ctrl.value = clampCartridgeValue(ctrl, rc.value ?? rc.default ?? ctrl.min);
      } else if (type === 'tilt') {
        ctrl.spring = rc.spring !== false;
        ctrl.value = clampCartridgeValue(ctrl, rc.value ?? rc.default ?? { x: 0, y: 0 });
      } else if (type === 'xy') {
        ctrl.hasZ = Boolean(rc.hasZ);
        ctrl.value = clampCartridgeValue(ctrl, rc.value ?? rc.default ?? { x: 0, y: 0 });
      } else if (type === 'toggle') {
        ctrl.value = Boolean(rc.value ?? rc.default ?? false);
      } else if (type === 'choice') {
        const opts = Array.isArray(rc.options) ? rc.options.map((o) => String(o).trim()).filter(Boolean) : [];
        if (opts.length < 2) return { ok: false, error: `Choice "${key}" needs at least 2 options.` };
        ctrl.options = opts.slice(0, 12);
        ctrl.value = ctrl.options.includes(String(rc.value ?? '')) ? String(rc.value) : ctrl.options[0];
      } else if (type === 'color') {
        ctrl.value = HEX_RE.test(String(rc.value || '')) ? String(rc.value) : '#f5c162';
      } else if (type === 'palette') {
        ctrl.followAlbumArt = rc.followAlbumArt !== false;
        const arr = Array.isArray(rc.value) ? rc.value.map(String).filter((c) => HEX_RE.test(c)).slice(0, 5) : [];
        ctrl.value = arr.length >= 2 ? arr : ['#dc2626', '#2563eb', '#f8fafc'];
      }
      controls.push(ctrl);
    }
    const panelObj: CartridgePanel = { id: pid, title, controls };
    if (Array.isArray(rp.modules) && rp.modules.length) {
      const scoped = rp.modules.map((m) => slugifyCartridgeId(String(m))).filter(Boolean);
      if (scoped.length) panelObj.modules = scoped;
    }
    panels.push(panelObj);
  }

  const rawLooks = Array.isArray(raw.looks) && raw.looks.length
    ? raw.looks
    : (Array.isArray(raw.presets) ? raw.presets : []);

  const looks: CartridgeLook[] = [];
  for (const rp of rawLooks.slice(0, CARTRIDGE_MAX_LOOKS)) {
    const p = rp as Record<string, unknown>;
    if (!p || typeof p !== 'object' || !String(p.name || '').trim()) continue;
    const values: Record<string, CartridgeControlValue> = {};
    if (p.values && typeof p.values === 'object') {
      for (const panel of panels) {
        for (const ctrl of panel.controls) {
          const v = (p.values as Record<string, unknown>)[ctrl.key];
          if (v !== undefined) values[ctrl.key] = clampCartridgeValue(ctrl, v);
        }
      }
    }
    const lookObj: CartridgeLook = {
      id: slugifyCartridgeId(String(p.id || p.name)) || `look-${looks.length + 1}`,
      name: String(p.name).trim().slice(0, 48),
      values,
    };
    if (typeof p.description === 'string' && p.description.trim()) lookObj.description = p.description.trim().slice(0, 180);
    if (typeof p.accent === 'string' && HEX_RE.test(p.accent)) lookObj.accent = p.accent;
    if (Array.isArray(p.palette) && p.palette.length >= 2) lookObj.palette = p.palette.slice(0, 4).map(String);
    if (typeof p.module === 'string' && p.module.trim()) {
      const modId = slugifyCartridgeId(p.module);
      if (modKeys.length && !modules[modId]) return { ok: false, error: `Look "${lookObj.name}" references unknown module "${modId}".` };
      lookObj.module = modId;
    } else if (modKeys.length) {
      lookObj.module = modKeys[0];
    }
    looks.push(lookObj);
  }

  const rawHw = (raw.hardware as Record<string, unknown> | undefined)?.['cg-l1'] as Record<string, unknown> | undefined;
  const cgL1: Partial<Record<CgL1Slot, HardwareBinding>> = {};
  if (rawHw && typeof rawHw === 'object') {
    for (const slot of CG_L1_SLOTS) {
      const b = rawHw[slot];
      if (b && typeof b === 'object') {
        const entry = b as Record<string, unknown>;
        const clean: HardwareBinding = {};
        if (typeof entry.control === 'string' && seenKeys.has(entry.control)) clean.control = entry.control;
        if (typeof entry.action === 'string' && entry.action.trim()) clean.action = entry.action.trim();
        if (Number.isFinite(Number(entry.step)) && Number(entry.step) > 0) clean.step = Number(entry.step);
        if (Object.keys(clean).length) cgL1[slot] = clean;
      }
    }
  }

  const madeRaw = (raw.made && typeof raw.made === 'object' ? raw.made : {}) as Record<string, unknown>;
  const by = String(madeRaw.by || raw.author || 'Vibe Coder').trim().slice(0, 48) || 'Vibe Coder';

  return {
    ok: true,
    cartridge: {
      schema: 'chromaglass-cartridge',
      version: Number(raw.version) || 2,
      id,
      name,
      description: String(raw.description || madeRaw.about || '').trim().slice(0, 280),
      author: by,
      renderer,
      accent: HEX_RE.test(String(raw.accent || '')) ? String(raw.accent) : '#34d399',
      palette: Array.isArray(raw.palette) && raw.palette.length >= 2 ? raw.palette.slice(0, 4).map(String) : ['#34d399', '#38bdf8', '#f43f5e'],
      panels,
      looks,
      presets: looks,
      ...(modKeys.length ? { modules } : {}),
      hardware: Object.keys(cgL1).length ? { 'cg-l1': cgL1 } : {},
      made: { id: String(madeRaw.id || id).slice(0, 80), by, version: String(madeRaw.version || '1.0').slice(0, 24) },
      code,
    },
  };
}

const SAMPLE_LOOKS: CartridgeLook[] = [
  { id: 'emerald-lab', name: 'Emerald Lab', values: { mode: 'rings', rings: 8, bloom: 0.85, mirror: false } },
  { id: 'spiral-cathedral', name: 'Spiral Cathedral', values: { mode: 'spiral', rings: 12, bloom: 1.15, mirror: true } },
  { id: 'velvet-mandala', name: 'Velvet Mandala', values: { mode: 'mandala', rings: 10, bloom: 0.7, mirror: true } },
];

export const BUILTIN_SAMPLE_CARTRIDGE: CartridgeManifest = {
  schema: 'chromaglass-cartridge',
  version: 2,
  id: 'phosphor-dish',
  name: 'Phosphor Dish',
  description: 'Reference multi-panel visual cartridge with Gravity Tilt, looks, and CG-L1 brass bindings.',
  author: 'ChromaGlass Lab',
  renderer: 'shader',
  accent: '#34d399',
  palette: ['#34d399', '#38bdf8', '#f43f5e'],
  panels: [
    {
      id: 'optics',
      title: 'Optics & Glow',
      controls: [
        { key: 'drive', type: 'knob', label: 'Audio Drive', min: 0, max: 2.5, step: 0.05, value: 1.1 },
        { key: 'rings', type: 'knob', label: 'Ring Count', min: 3, max: 18, step: 1, value: 8 },
        { key: 'bloom', type: 'slider', label: 'Phosphor', min: 0.1, max: 1.5, step: 0.05, value: 0.85 },
        { key: 'mode', type: 'choice', label: 'Geometry', options: ['rings', 'spiral', 'mandala'], value: 'rings' },
        { key: 'tint', type: 'color', label: 'Core Tint', value: '#34d399' },
      ],
    },
    {
      id: 'dish',
      title: 'Dish & Gravity',
      controls: [
        { key: 'tilt', type: 'tilt', label: 'Gravity Tilt', spring: true, value: { x: 0, y: 0 } },
        { key: 'center', type: 'xy', label: 'Lens Focus', value: { x: 0, y: 0 } },
        { key: 'mirror', type: 'toggle', label: 'Kaleidoscope', value: false },
        { key: 'burst', type: 'button', label: 'Pulse Burst', value: 0 },
      ],
    },
  ],
  looks: SAMPLE_LOOKS,
  presets: SAMPLE_LOOKS,
  hardware: {
    'cg-l1': {
      'pulse.turn': { control: 'drive', step: 0.08 },
      'drift.turn': { control: 'bloom', step: 0.05 },
      'visuals.left': { action: 'preset.prev' },
      'visuals.right': { action: 'preset.next' },
      'visuals.down': { control: 'burst' },
    },
  },
  made: { id: 'chromaglass.phosphor-dish', by: 'ChromaGlass Lab', version: '1.0' },
  code: '// @shader\n#version 300 es\nprecision highp float;\nin vec2 vUv;\nout vec4 fragColor;\nvoid main(){ fragColor = vec4(vUv, 0.5, 1.0); }',
  builtinSample: true,
};
