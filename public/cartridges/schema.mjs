/**
 * ChromaGlass Visual Cartridge Schema v2 — Shared Validator & Normalizer.
 *
 * Pure ES module (works identically in Node.js 22 and modern browsers, zero deps).
 * Supports both:
 *  - v1 single-code cartridges (2D Canvas JS, WebGL2 GLSL `// @shader`, MilkDrop `// @milk`)
 *  - v2 multi-panel visual instruments with any reasonable number of panels (up to 8)
 *    and controls (up to 64) using ChromaGlass's native widget vocabulary:
 *      knob | slider | tilt | xy | toggle | button | choice | color | palette
 *    plus named presets, `made` creator attribution, and CG-L1 hardware control defaults.
 */

export const CARTRIDGE_SCHEMA = 'chromaglass-cartridge';
export const CARTRIDGE_VERSION = 2;

export const MAX_PANELS = 12;
export const MAX_CONTROLS = 64;
export const MAX_MODULES = 12;
export const MAX_LOOKS = 32;
export const MAX_PRESETS = MAX_LOOKS;
export const MAX_CODE_BYTES = 512 * 1024;

export const RENDERERS = Object.freeze(['2d', 'shader', 'wgsl', 'milk']);
export const GPU_TIERS = Object.freeze(['base', 'desktop', 'pro']);
export const MOD_SOURCES = Object.freeze(['none', 'bass', 'mid', 'treble', 'beat', 'energy', 'onset']);
export const CONTROL_TYPES = Object.freeze([
  'knob',
  'slider',
  'tilt',
  'xy',
  'toggle',
  'button',
  'choice',
  'color',
  'palette',
]);

/** Canonical physical gestures emitted by CG-L1's 5-control brass front panel. */
export const CG_L1_SLOTS = Object.freeze([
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
]);

/** Slots protected from automatic cartridge remap unless the owner explicitly opts in. */
export const PROTECTED_CG_L1_SLOTS = Object.freeze([
  'input.turn',
  'music.left',
  'music.right',
  'music.down',
  'music.analog',
]);

const ID_RE = /^[a-z0-9][a-z0-9-_]{1,40}$/;
const KEY_RE = /^[a-z][a-zA-Z0-9_]{0,31}$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function slugifyCartridgeId(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function inferRenderer(code = '', hint = '') {
  const h = String(hint || '').toLowerCase().trim();
  if (h === 'glsl' || h === 'frag' || h === 'webgl2' || h === 'shader') return 'shader';
  if (h === 'wgsl' || h === 'webgpu') return 'wgsl';
  if (h === 'milk' || h === 'milkdrop') return 'milk';
  if (h === '2d' || h === 'canvas' || h === 'canvas2d' || h === 'js') return '2d';
  const text = String(code || '');
  if (/^\s*\/\/\s*@milk\b/i.test(text) || /^\s*\[preset\d+\]/im.test(text)) return 'milk';
  if (/^\s*\/\/\s*@wgsl\b/i.test(text) || /@fragment\s+fn\b/.test(text)) return 'wgsl';
  if (/^\s*\/\/\s*@shader\b/i.test(text) || /^\s*#version\s+300\s+es\b/m.test(text) || /\bvoid\s+mainImage\s*\(/.test(text)) return 'shader';
  return '2d';
}

export function uniformNameFor(key) {
  return `u_${String(key || '').replace(/[^a-zA-Z0-9_]/g, '')}`;
}

export function defaultValueForControl(ctrl) {
  switch (ctrl.type) {
    case 'knob':
    case 'slider': {
      const min = Number.isFinite(Number(ctrl.min)) ? Number(ctrl.min) : 0;
      const max = Number.isFinite(Number(ctrl.max)) ? Number(ctrl.max) : 1;
      const raw = Number.isFinite(Number(ctrl.value)) ? Number(ctrl.value) : min;
      return clampNumber(raw, Math.min(min, max), Math.max(min, max));
    }
    case 'tilt': {
      const v = ctrl.value && typeof ctrl.value === 'object' ? ctrl.value : {};
      return {
        x: clampNumber(Number(v.x) || 0, -1, 1),
        y: clampNumber(Number(v.y) || 0, -1, 1),
      };
    }
    case 'xy': {
      const v = ctrl.value && typeof ctrl.value === 'object' ? ctrl.value : {};
      const out = {
        x: clampNumber(Number(v.x) || 0, -1, 1),
        y: clampNumber(Number(v.y) || 0, -1, 1),
      };
      if (ctrl.hasZ || Number.isFinite(Number(v.z))) {
        out.z = clampNumber(Number.isFinite(Number(v.z)) ? Number(v.z) : 0.5, 0, 1);
      }
      return out;
    }
    case 'toggle':
      return Boolean(ctrl.value);
    case 'button':
      return 0;
    case 'choice': {
      const opts = Array.isArray(ctrl.options) && ctrl.options.length ? ctrl.options : ['default'];
      const val = String(ctrl.value ?? opts[0]);
      return opts.includes(val) ? val : opts[0];
    }
    case 'color':
      return HEX_RE.test(String(ctrl.value || '')) ? String(ctrl.value) : '#f5c162';
    case 'palette': {
      const arr = Array.isArray(ctrl.value)
        ? ctrl.value.filter((c) => HEX_RE.test(String(c || ''))).slice(0, 5)
        : [];
      return arr.length >= 2 ? arr : ['#dc2626', '#2563eb', '#f8fafc'];
    }
    default:
      return 0;
  }
}

export function clampControlValue(ctrl, value) {
  if (!ctrl) return value;
  switch (ctrl.type) {
    case 'knob':
    case 'slider': {
      const n = Number(value);
      if (!Number.isFinite(n)) return ctrl.value;
      let clamped = clampNumber(n, ctrl.min, ctrl.max);
      if (ctrl.step && ctrl.step > 0) {
        const steps = Math.round((clamped - ctrl.min) / ctrl.step);
        clamped = clampNumber(ctrl.min + steps * ctrl.step, ctrl.min, ctrl.max);
        clamped = Math.round(clamped * 10000) / 10000;
      }
      return clamped;
    }
    case 'tilt': {
      const v = value && typeof value === 'object' ? value : {};
      return {
        x: Math.round(clampNumber(Number(v.x) || 0, -1, 1) * 1000) / 1000,
        y: Math.round(clampNumber(Number(v.y) || 0, -1, 1) * 1000) / 1000,
      };
    }
    case 'xy': {
      const v = value && typeof value === 'object' ? value : {};
      const out = {
        x: Math.round(clampNumber(Number(v.x) || 0, -1, 1) * 1000) / 1000,
        y: Math.round(clampNumber(Number(v.y) || 0, -1, 1) * 1000) / 1000,
      };
      if (ctrl.hasZ || Number.isFinite(Number(v.z))) {
        out.z = Math.round(clampNumber(Number.isFinite(Number(v.z)) ? Number(v.z) : 0.5, 0, 1) * 1000) / 1000;
      }
      return out;
    }
    case 'toggle':
      return Boolean(value);
    case 'button':
      return Number(value) > 0 ? 1 : 0;
    case 'choice': {
      const s = String(value ?? '');
      return ctrl.options.includes(s) ? s : ctrl.value;
    }
    case 'color': {
      const s = String(value || '').trim();
      return HEX_RE.test(s) ? s : ctrl.value;
    }
    case 'palette': {
      if (!Array.isArray(value)) return ctrl.value;
      const clean = value.map((c) => String(c || '').trim()).filter((c) => HEX_RE.test(c)).slice(0, 5);
      return clean.length >= 2 ? clean : ctrl.value;
    }
    default:
      return value;
  }
}

function clampNumber(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function listControls(cartridge) {
  const out = [];
  for (const panel of cartridge?.panels || []) {
    for (const ctrl of panel?.controls || []) {
      out.push(ctrl);
    }
  }
  return out;
}

export function getControlMap(cartridge) {
  const map = new Map();
  for (const ctrl of listControls(cartridge)) {
    map.set(ctrl.key, ctrl);
  }
  return map;
}

export function buildDefaultParams(cartridge) {
  const out = {};
  for (const ctrl of listControls(cartridge)) {
    out[ctrl.key] = structuredClone(ctrl.value);
  }
  return out;
}

export function resolveParams(cartridge, overrides = {}) {
  const out = buildDefaultParams(cartridge);
  const ctrlMap = getControlMap(cartridge);
  if (overrides && typeof overrides === 'object') {
    for (const [key, val] of Object.entries(overrides)) {
      const ctrl = ctrlMap.get(key);
      if (ctrl) out[key] = clampControlValue(ctrl, val);
    }
  }
  return out;
}

function normalizeControl(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const key = String(raw.key || '').trim();
  const type = String(raw.type || 'knob').toLowerCase().trim();
  const label = String(raw.label || raw.name || key).trim().slice(0, 40) || key;
  const base = { key, type, label };
  if (typeof raw.hint === 'string' && raw.hint.trim()) {
    base.hint = raw.hint.trim().slice(0, 120);
  }
  if (type === 'knob' || type === 'slider') {
    const a = Number.isFinite(Number(raw.min)) ? Number(raw.min) : 0;
    const b = Number.isFinite(Number(raw.max)) ? Number(raw.max) : 1;
    base.min = Math.min(a, b);
    base.max = Math.max(a, b);
    if (base.max === base.min) base.max = base.min + 1;
    const step = Number(raw.step);
    if (Number.isFinite(step) && step > 0) base.step = step;
    if (typeof raw.unit === 'string' && raw.unit.trim()) base.unit = raw.unit.trim().slice(0, 12);
    if (raw.mod && typeof raw.mod === 'object') {
      const src = String(raw.mod.source || 'none').toLowerCase().trim();
      const amt = clampNumber(Number(raw.mod.amount) || 0, -1, 1);
      if (MOD_SOURCES.includes(src) && src !== 'none' && Math.abs(amt) > 0.001) {
        base.mod = { source: src, amount: Math.round(amt * 100) / 100 };
      }
    }
    base.value = defaultValueForControl({ ...base, value: raw.value ?? raw.default });
  } else if (type === 'tilt') {
    base.spring = raw.spring !== false;
    base.value = defaultValueForControl({ ...base, value: raw.value ?? raw.default });
  } else if (type === 'xy') {
    base.hasZ = Boolean(raw.hasZ);
    base.value = defaultValueForControl({ ...base, value: raw.value ?? raw.default });
  } else if (type === 'toggle') {
    base.value = Boolean(raw.value ?? raw.default ?? false);
  } else if (type === 'button') {
    base.value = 0;
  } else if (type === 'choice') {
    const opts = Array.isArray(raw.options)
      ? [...new Set(raw.options.map((o) => String(o).trim()).filter(Boolean))].slice(0, 12)
      : [];
    base.options = opts.length ? opts : ['default'];
    base.value = defaultValueForControl({ ...base, value: raw.value ?? raw.default });
  } else if (type === 'color') {
    base.value = defaultValueForControl({ ...base, value: raw.value ?? raw.default });
  } else if (type === 'palette') {
    base.followAlbumArt = raw.followAlbumArt !== false;
    base.value = defaultValueForControl({ ...base, value: raw.value ?? raw.default });
  }
  return base;
}

function normalizeHardwareBindings(rawInput) {
  const out = {};
  const src = rawInput?.hardware?.['cg-l1'] || rawInput?.hardware?.cgL1 || rawInput?.lamp || null;
  if (!src || typeof src !== 'object') return out;

  // Support shorthand `"lamp": { "pulse": "drive", "drift": "speed", "hold": "burst" }`
  if (typeof src.pulse === 'string' && src.pulse.trim()) {
    out['pulse.turn'] = { control: src.pulse.trim() };
  }
  if (typeof src.drift === 'string' && src.drift.trim()) {
    out['drift.turn'] = { control: src.drift.trim() };
  }
  if (typeof src.hold === 'string' && src.hold.trim()) {
    out['visuals.down'] = { control: src.hold.trim() };
  }

  for (const [slot, binding] of Object.entries(src)) {
    if (!CG_L1_SLOTS.includes(slot)) continue;
    if (typeof binding === 'string' && binding.trim()) {
      out[slot] = { control: binding.trim() };
    } else if (binding && typeof binding === 'object') {
      const clean = {};
      if (typeof binding.control === 'string' && binding.control.trim()) clean.control = binding.control.trim();
      if (typeof binding.action === 'string' && binding.action.trim()) clean.action = binding.action.trim();
      if (typeof binding.axis === 'string' && (binding.axis === 'x' || binding.axis === 'y' || binding.axis === 'z')) {
        clean.axis = binding.axis;
      }
      if (Number.isFinite(Number(binding.step)) && Number(binding.step) > 0) clean.step = Number(binding.step);
      if (binding.invert !== undefined) clean.invert = Boolean(binding.invert);
      if (typeof binding.mode === 'string' && (binding.mode === 'discrete' || binding.mode === 'analog')) {
        clean.mode = binding.mode;
      }
      if (Object.keys(clean).length) out[slot] = clean;
    }
  }
  return out;
}

function byteLen(text) {
  return typeof TextEncoder !== 'undefined'
    ? new TextEncoder().encode(text).length
    : Buffer.byteLength(text, 'utf8');
}

function validateRenderCode(label, renderer, code, checkJsSyntax, errors) {
  if (!code) {
    errors.push(`${label} code cannot be empty.`);
    return;
  }
  if (renderer === 'shader' && !/#version\s+300\s+es\b/.test(code) && !/\bvoid\s+mainImage\s*\(/.test(code)) {
    errors.push(`${label} GLSL shader must declare "#version 300 es" or a Shadertoy "void mainImage(...)".`);
  }
  if (renderer === 'milk' && !/\[preset\d+\]/i.test(code) && !/^\s*\/\/\s*@milk\b/i.test(code)) {
    errors.push(`${label} MilkDrop preset must include a [preset00] block or "// @milk" header.`);
  }
  if (renderer === '2d' && checkJsSyntax) {
    try {
      new Function('ctx', 'w', 'h', 't', 'audio', 'state', 'params', 'triggers', code);
    } catch (err) {
      errors.push(`${label} 2D Canvas JS syntax error: ${err.message}`);
    }
  }
}

/** Resolve the active Look object and active module id for a Cartridge. */
export function resolveActiveLook(cartridge, lookIndex = 0) {
  const looks = Array.isArray(cartridge?.looks) && cartridge.looks.length
    ? cartridge.looks
    : (Array.isArray(cartridge?.presets) ? cartridge.presets : []);
  const idx = looks.length
    ? (lookIndex >= 0 && lookIndex < looks.length ? lookIndex : 0)
    : -1;
  const look = idx >= 0 ? looks[idx] : null;
  const moduleKeys = cartridge?.modules && typeof cartridge.modules === 'object'
    ? Object.keys(cartridge.modules)
    : [];
  const activeModule = (look?.module && moduleKeys.includes(look.module))
    ? look.module
    : (moduleKeys[0] || '');
  return { look, lookIndex: idx, activeModule };
}

/** Filter a Cartridge's panels to those visible for the active module. */
export function getVisiblePanels(cartridge, activeModule = '') {
  const panels = Array.isArray(cartridge?.panels) ? cartridge.panels : [];
  if (!activeModule) return panels;
  const filtered = panels.filter((p) => !Array.isArray(p.modules) || !p.modules.length || p.modules.includes(activeModule));
  return filtered.length ? filtered : panels;
}

/**
 * Validate and normalize a v1 or v2 cartridge manifest/object (single-engine or multi-module/multi-look pack).
 * Returns `{ ok, errors, warnings, cartridge }`.
 */
export function validateCartridge(input, { checkJsSyntax = true } = {}) {
  const errors = [];
  const warnings = [];

  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['Cartridge must be a JSON object.'], warnings, cartridge: null };
  }

  const name = String(input.name || '').trim().slice(0, 64);
  const id = slugifyCartridgeId(input.id || name);

  if (!name) errors.push('Cartridge "name" is required (1..64 chars).');
  if (!id || !ID_RE.test(id)) errors.push('Cartridge "id" must be 2..41 lowercase letters, digits, "-" or "_".');

  // Optional multi-module pack: `modules: { [moduleId]: { renderer?, code } }`
  const modules = {};
  let totalBytes = 0;
  if (input.modules && typeof input.modules === 'object' && !Array.isArray(input.modules)) {
    const entries = Object.entries(input.modules);
    if (entries.length > MAX_MODULES) {
      errors.push(`At most ${MAX_MODULES} modules are allowed per Cartridge (got ${entries.length}).`);
    }
    for (const [rawModId, rawMod] of entries.slice(0, MAX_MODULES)) {
      const modId = slugifyCartridgeId(rawModId);
      if (!modId || !ID_RE.test(modId)) {
        errors.push(`Invalid module id "${rawModId}".`);
        continue;
      }
      const modCode = typeof rawMod === 'string' ? rawMod.trim() : String(rawMod?.code || '').trim();
      const modRenderer = inferRenderer(modCode, typeof rawMod === 'object' ? (rawMod?.renderer || rawMod?.format || input.renderer) : input.renderer);
      totalBytes += byteLen(modCode);
      validateRenderCode(`Module "${modId}"`, modRenderer, modCode, checkJsSyntax, errors);
      modules[modId] = {
        id: modId,
        name: typeof rawMod === 'object' && rawMod?.name ? String(rawMod.name).trim().slice(0, 48) : modId,
        renderer: modRenderer,
        code: modCode,
      };
    }
  }

  const moduleKeys = Object.keys(modules);
  let code = String(input.code || '').trim();
  let renderer = inferRenderer(code, input.renderer || input.format);

  if (moduleKeys.length > 0) {
    if (!code) {
      code = modules[moduleKeys[0]].code;
      renderer = modules[moduleKeys[0]].renderer;
    } else {
      totalBytes += byteLen(code);
      validateRenderCode('Cartridge', renderer, code, checkJsSyntax, errors);
    }
  } else {
    totalBytes += byteLen(code);
    validateRenderCode('Cartridge', renderer, code, checkJsSyntax, errors);
  }

  if (totalBytes > MAX_CODE_BYTES) {
    errors.push(`Cartridge total code exceeds ${Math.round(MAX_CODE_BYTES / 1024)} KB limit.`);
  }

  // Normalize panels (also accept flat `dials` array for easy migration from add-ons)
  const rawPanels = Array.isArray(input.panels)
    ? input.panels
    : (Array.isArray(input.dials) && input.dials.length
        ? [{ id: 'controls', title: 'Controls', controls: input.dials.map((d) => ({ type: 'knob', ...d })) }]
        : []);

  if (rawPanels.length > MAX_PANELS) {
    errors.push(`At most ${MAX_PANELS} control panels are allowed (got ${rawPanels.length}).`);
  }

  const seenPanelIds = new Set();
  const seenKeys = new Set();
  const panels = [];
  let totalControls = 0;

  for (let pIdx = 0; pIdx < Math.min(rawPanels.length, MAX_PANELS); pIdx++) {
    const rp = rawPanels[pIdx];
    if (!rp || typeof rp !== 'object') {
      errors.push(`Panel #${pIdx + 1} must be an object.`);
      continue;
    }
    const pTitle = String(rp.title || rp.name || `Panel ${pIdx + 1}`).trim().slice(0, 40);
    const pId = slugifyCartridgeId(rp.id || pTitle || `panel-${pIdx + 1}`) || `panel-${pIdx + 1}`;
    if (seenPanelIds.has(pId)) {
      errors.push(`Duplicate panel id "${pId}".`);
      continue;
    }
    seenPanelIds.add(pId);
    const rawControls = Array.isArray(rp.controls) ? rp.controls : [];
    const controls = [];
    for (const rc of rawControls) {
      totalControls += 1;
      if (totalControls > MAX_CONTROLS) {
        errors.push(`At most ${MAX_CONTROLS} total controls are allowed across all panels.`);
        break;
      }
      if (!rc || typeof rc !== 'object') {
        errors.push(`Panel "${pTitle}" has a non-object control entry.`);
        continue;
      }
      const key = String(rc.key || '').trim();
      const type = String(rc.type || 'knob').toLowerCase().trim();
      if (!KEY_RE.test(key)) {
        errors.push(`Invalid control key "${key}" in panel "${pTitle}" (must match /^[a-z][a-zA-Z0-9_]{0,31}$/).`);
        continue;
      }
      if (seenKeys.has(key)) {
        errors.push(`Duplicate control key "${key}".`);
        continue;
      }
      if (!CONTROL_TYPES.includes(type)) {
        errors.push(`Unsupported control type "${type}" on "${key}". Allowed: ${CONTROL_TYPES.join(', ')}.`);
        continue;
      }
      if (type === 'choice' && (!Array.isArray(rc.options) || rc.options.length < 2)) {
        errors.push(`Choice control "${key}" needs at least 2 options.`);
        continue;
      }
      seenKeys.add(key);
      controls.push(normalizeControl(rc));
    }
    const panelObj = { id: pId, title: pTitle, controls };
    if (Array.isArray(rp.modules) && rp.modules.length) {
      const scoped = rp.modules.map((m) => slugifyCartridgeId(m)).filter(Boolean);
      for (const m of scoped) {
        if (moduleKeys.length && !modules[m]) {
          warnings.push(`Panel "${pTitle}" scopes to unknown module "${m}".`);
        }
      }
      if (scoped.length) panelObj.modules = scoped;
    }
    panels.push(panelObj);
  }

  // Validate Looks (first-class `looks[]` with backwards-compatible `presets[]` alias)
  const ctrlMap = new Map();
  for (const p of panels) for (const c of p.controls) ctrlMap.set(c.key, c);

  const rawLooks = Array.isArray(input.looks) && input.looks.length
    ? input.looks
    : (Array.isArray(input.presets) ? input.presets : []);

  const looks = [];
  if (rawLooks.length) {
    if (rawLooks.length > MAX_LOOKS) {
      warnings.push(`Looks trimmed to ${MAX_LOOKS}.`);
    }
    for (const rl of rawLooks.slice(0, MAX_LOOKS)) {
      if (!rl || typeof rl !== 'object' || !String(rl.name || '').trim()) continue;
      const values = {};
      if (rl.values && typeof rl.values === 'object') {
        for (const [k, v] of Object.entries(rl.values)) {
          const ctrl = ctrlMap.get(k);
          if (!ctrl) {
            warnings.push(`Look "${rl.name}" references unknown control "${k}".`);
            continue;
          }
          values[k] = clampControlValue(ctrl, v);
        }
      }
      const lookObj = {
        id: slugifyCartridgeId(rl.id || rl.name) || `look-${looks.length + 1}`,
        name: String(rl.name).trim().slice(0, 48),
        values,
      };
      if (typeof rl.description === 'string' && rl.description.trim()) {
        lookObj.description = rl.description.trim().slice(0, 180);
      }
      if (typeof rl.accent === 'string' && HEX_RE.test(rl.accent)) {
        lookObj.accent = rl.accent;
      }
      if (Array.isArray(rl.palette) && rl.palette.length >= 2) {
        lookObj.palette = rl.palette.slice(0, 4).map((c) => String(c));
      }
      if (typeof rl.module === 'string' && rl.module.trim()) {
        const modId = slugifyCartridgeId(rl.module);
        if (moduleKeys.length && !modules[modId]) {
          errors.push(`Look "${lookObj.name}" references unknown module "${modId}".`);
        } else {
          lookObj.module = modId;
        }
      } else if (moduleKeys.length) {
        lookObj.module = moduleKeys[0];
      }
      const lookHw = normalizeHardwareBindings(rl);
      if (Object.keys(lookHw).length) {
        for (const [slot, binding] of Object.entries(lookHw)) {
          if (binding.control && !ctrlMap.has(binding.control)) {
            errors.push(`Look "${lookObj.name}" hardware binding "${slot}" references unknown control "${binding.control}".`);
          }
        }
        lookObj.hardware = { 'cg-l1': lookHw };
      }
      looks.push(lookObj);
    }
  }

  // Validate top-level CG-L1 hardware mapping proposals
  const cgL1 = normalizeHardwareBindings(input);
  for (const [slot, binding] of Object.entries(cgL1)) {
    if (binding.control && !ctrlMap.has(binding.control)) {
      errors.push(`Hardware binding "${slot}" references unknown control "${binding.control}".`);
    }
    if (PROTECTED_CG_L1_SLOTS.includes(slot)) {
      warnings.push(`Slot "${slot}" is user-protected by default; owners must enable Input/Music remapping for it to activate automatically.`);
    }
  }

  // Attribution (`made` block matches chromaglass/kit/MAKERS.md)
  const madeRaw = input.made && typeof input.made === 'object' ? input.made : {};
  const author = String(madeRaw.by || input.author || 'Unnamed maker').trim().slice(0, 48) || 'Unnamed maker';
  const made = {
    id: String(madeRaw.id || id).trim().slice(0, 80),
    by: author,
    version: String(madeRaw.version || '1.0').trim().slice(0, 24),
    ...(typeof madeRaw.about === 'string' && madeRaw.about.trim() ? { about: madeRaw.about.trim().slice(0, 240) } : {}),
    ...(typeof madeRaw.terms === 'string' && madeRaw.terms.trim() ? { terms: madeRaw.terms.trim().slice(0, 240) } : {}),
  };

  const palette = Array.isArray(input.palette) && input.palette.length >= 2
    ? input.palette.slice(0, 4).map((c) => String(c))
    : ['#f59e0b', '#38bdf8', '#f43f5e'];

  const capRaw = input.capabilities && typeof input.capabilities === 'object' ? input.capabilities : null;
  const gpuTier = capRaw && GPU_TIERS.includes(String(capRaw.gpuTier || '').toLowerCase())
    ? String(capRaw.gpuTier).toLowerCase()
    : 'base';
  const capabilities = {
    gpuTier,
    feedback: Boolean(capRaw?.feedback || /\buPrevFrame\b|\biChannel0\b/.test(code)),
    audioTex: Boolean(capRaw?.audioTex || /\buAudioTex\b|\biChannel1\b/.test(code)),
    noiseTex: Boolean(capRaw?.noiseTex || /\buNoiseTex\b|\biChannel2\b/.test(code)),
    postFx: Boolean(capRaw?.postFx || /\buPlateTex\b|\biChannel3\b/.test(code)),
    fluid: Boolean(capRaw?.fluid || /\b(?:uFluidVel|uFluidField|uFluidDye|fluidVel|fluidField|fluidDye)\b/.test(code)),
    ...(Array.isArray(capRaw?.features) && capRaw.features.length
      ? { features: capRaw.features.slice(0, 12).map((f) => String(f).trim().slice(0, 32)).filter(Boolean) }
      : {}),
  };

  const cartridge = {
    schema: CARTRIDGE_SCHEMA,
    version: CARTRIDGE_VERSION,
    id,
    name,
    description: String(input.description || made.about || '').trim().slice(0, 280),
    author,
    renderer,
    format: renderer, // backward compatibility with v1 consumers
    accent: typeof input.accent === 'string' && HEX_RE.test(input.accent) ? input.accent : '#fbbf24',
    palette,
    capabilities,
    panels,
    looks,
    presets: looks, // backwards-compatible mirror of `looks`
    ...(moduleKeys.length ? { modules } : {}),
    hardware: Object.keys(cgL1).length ? { 'cg-l1': cgL1 } : {},
    made,
    code,
    updatedAt: Number(input.updatedAt) || Date.now(),
  };

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    cartridge: errors.length === 0 ? cartridge : null,
  };
}
