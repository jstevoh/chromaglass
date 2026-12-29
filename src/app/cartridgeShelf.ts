import { useSyncExternalStore } from 'react';
import {
  BUILTIN_SAMPLE_CARTRIDGE,
  buildCartridgeDefaults,
  clampCartridgeValue,
  defaultHardwareMap,
  parseCartridgeJson,
  type CartridgeControlValue,
  type CartridgeManifest,
  type CartridgeMixSlot,
  type CgL1Slot,
  type HardwareBinding,
  type HardwareMapConfig,
} from '../lib/cartridge';

/**
 * Performer's Visual Cartridge shelf + dual Mixer Slots (A/B) + CG-L1 Hardware Mapping store.
 * SSR-safe so `npm run panelkinds` and headless checks render without DOM storage.
 */

const STORAGE_SHELF = 'chromaglass:cartridges:v2';
const STORAGE_HWMAP = 'chromaglass:cg-l1-hwmap:v1';

export interface CartridgeShelfState {
  cartridges: CartridgeManifest[];
  activeId: string | null;
  params: Record<string, Record<string, CartridgeControlValue>>;
  presetIndex: Record<string, number>;
  mixerSlots: { a: CartridgeMixSlot; b: CartridgeMixSlot };
  lastTrigger: { cartridgeId: string; key: string; seq: number } | null;
  error: string | null;
  hardwareMap: HardwareMapConfig;
}

const listeners = new Set<() => void>();
let triggerSeq = 0;

function loadInitial(): CartridgeShelfState {
  const base: CartridgeShelfState = {
    cartridges: [BUILTIN_SAMPLE_CARTRIDGE],
    activeId: BUILTIN_SAMPLE_CARTRIDGE.id,
    params: { [BUILTIN_SAMPLE_CARTRIDGE.id]: buildCartridgeDefaults(BUILTIN_SAMPLE_CARTRIDGE) },
    presetIndex: {},
    mixerSlots: {
      a: { enabled: true, cartridgeId: BUILTIN_SAMPLE_CARTRIDGE.id, lookIndex: 0, blend: 'screen', opacity: 1, position: 'over' },
      b: { enabled: false, cartridgeId: null, lookIndex: 0, blend: 'screen', opacity: 0, position: 'under' },
    },
    lastTrigger: null,
    error: null,
    hardwareMap: defaultHardwareMap(),
  };
  if (typeof window === 'undefined' || !window.localStorage) return base;
  try {
    const saved = window.localStorage.getItem(STORAGE_SHELF);
    if (saved) {
      const parsed = JSON.parse(saved) as CartridgeManifest[];
      if (Array.isArray(parsed) && parsed.length) {
        const byId = new Map<string, CartridgeManifest>([[BUILTIN_SAMPLE_CARTRIDGE.id, BUILTIN_SAMPLE_CARTRIDGE]]);
        for (const item of parsed) if (item?.id) byId.set(item.id, item);
        base.cartridges = [...byId.values()];
        for (const c of base.cartridges) base.params[c.id] = buildCartridgeDefaults(c);
      }
    }
    const savedHw = window.localStorage.getItem(STORAGE_HWMAP);
    if (savedHw) {
      const parsedHw = JSON.parse(savedHw) as Partial<HardwareMapConfig>;
      base.hardwareMap = {
        ...defaultHardwareMap(),
        ...parsedHw,
        global: { ...(parsedHw?.global || {}) },
        perTarget: { ...(parsedHw?.perTarget || {}) },
      };
    }
  } catch { /* ignore storage errors */ }
  return base;
}

let snapshot: CartridgeShelfState = loadInitial();

function commit(next: CartridgeShelfState, persistShelf = false, persistHw = false) {
  snapshot = next;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      if (persistShelf) window.localStorage.setItem(STORAGE_SHELF, JSON.stringify(next.cartridges));
      if (persistHw) window.localStorage.setItem(STORAGE_HWMAP, JSON.stringify(next.hardwareMap));
    } catch { /* ignore quota errors */ }
  }
  for (const fn of listeners) fn();
}

export function useCartridgeShelf(): CartridgeShelfState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => snapshot,
    () => snapshot,
  );
}

export function setActiveCartridge(id: string | null): void {
  commit({ ...snapshot, activeId: id, error: null });
}

export function addCartridgeText(text: string): boolean {
  const res = parseCartridgeJson(text);
  if (!res.ok) {
    commit({ ...snapshot, error: res.error });
    return false;
  }
  const cart = res.cartridge;
  const rest = snapshot.cartridges.filter((c) => c.id !== cart.id);
  const nextCarts = [...rest, cart];
  commit({
    ...snapshot,
    cartridges: nextCarts,
    activeId: cart.id,
    params: { ...snapshot.params, [cart.id]: buildCartridgeDefaults(cart) },
    error: null,
  }, true);
  return true;
}

export function removeCartridge(id: string): void {
  const nextCarts = snapshot.cartridges.filter((c) => c.id !== id || c.builtinSample);
  const activeId = snapshot.activeId === id ? (nextCarts[0]?.id ?? null) : snapshot.activeId;
  commit({ ...snapshot, cartridges: nextCarts, activeId, error: null }, true);
}

export function setCartridgeParam(cartridgeId: string, key: string, value: unknown): void {
  const cart = snapshot.cartridges.find((c) => c.id === cartridgeId);
  if (!cart) return;
  let found = null;
  for (const p of cart.panels) {
    const c = p.controls.find((item) => item.key === key);
    if (c) { found = c; break; }
  }
  if (!found) return;
  const clamped = clampCartridgeValue(found, value);
  const cur = snapshot.params[cartridgeId] || buildCartridgeDefaults(cart);
  commit({
    ...snapshot,
    params: { ...snapshot.params, [cartridgeId]: { ...cur, [key]: clamped } },
  });
}

export function triggerCartridgeButton(cartridgeId: string, key: string): void {
  triggerSeq += 1;
  commit({
    ...snapshot,
    lastTrigger: { cartridgeId, key, seq: triggerSeq },
  });
}

export function applyCartridgePreset(cartridgeId: string, index: number): void {
  const cart = snapshot.cartridges.find((c) => c.id === cartridgeId);
  const preset = cart?.presets[index];
  if (!cart || !preset) return;
  const cur = snapshot.params[cartridgeId] || buildCartridgeDefaults(cart);
  commit({
    ...snapshot,
    params: { ...snapshot.params, [cartridgeId]: { ...cur, ...preset.values } },
    presetIndex: { ...snapshot.presetIndex, [cartridgeId]: index },
  });
}

export function updateHardwareMapProfile(profile: HardwareMapConfig['profile']): void {
  commit({ ...snapshot, hardwareMap: { ...snapshot.hardwareMap, profile } }, false, true);
}

export function updateHardwareMapOptions(partial: Partial<Pick<HardwareMapConfig, 'allowCartridgeInputMusicRemap' | 'osdEnabled'>>): void {
  commit({ ...snapshot, hardwareMap: { ...snapshot.hardwareMap, ...partial } }, false, true);
}

export function setHardwareSlotOverride(
  slot: CgL1Slot,
  binding: HardwareBinding | null,
  scope: 'global' | 'target',
  targetId = '',
): void {
  const hw = snapshot.hardwareMap;
  if (scope === 'target' && targetId) {
    const nextPer = { ...hw.perTarget };
    const bucket = { ...(nextPer[targetId] || {}) };
    if (binding === null) delete bucket[slot];
    else bucket[slot] = binding;
    if (Object.keys(bucket).length) nextPer[targetId] = bucket;
    else delete nextPer[targetId];
    commit({ ...snapshot, hardwareMap: { ...hw, perTarget: nextPer } }, false, true);
  } else {
    const nextGlobal = { ...hw.global };
    if (binding === null) delete nextGlobal[slot];
    else nextGlobal[slot] = binding;
    commit({ ...snapshot, hardwareMap: { ...hw, global: nextGlobal } }, false, true);
  }
}

export function resetHardwareMap(): void {
  commit({ ...snapshot, hardwareMap: defaultHardwareMap() }, false, true);
}

export function updateCartridgeMixSlot(
  slot: 'a' | 'b',
  partial: Partial<CartridgeMixSlot>,
): void {
  const cur = snapshot.mixerSlots[slot];
  const nextOpacity = partial.opacity !== undefined
    ? Math.max(0, Math.min(1, Number(partial.opacity) || 0))
    : cur.opacity;
  const next: CartridgeMixSlot = {
    ...cur,
    ...partial,
    opacity: nextOpacity,
  };
  commit({
    ...snapshot,
    mixerSlots: { ...snapshot.mixerSlots, [slot]: next },
  });
}
