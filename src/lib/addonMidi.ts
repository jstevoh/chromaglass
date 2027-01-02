/**
 * Shared validation and labels for add-on MIDI targets and set-list add-on lists
 * (PLAN 61c-2, docs/addons.md).
 *
 * Kept beside `src/lib/midi.ts` so that module stays under the 100 KB size limit,
 * and shared with `src/lib/setList.ts` so both files hold a stranger's JSON to
 * the exact same made-id and dial-key rules as `src/lib/addonFile.ts` and
 * `src/lib/strangerFile.ts`. Zero DOM imports and explicit `.ts` extension so
 * Node strip-types harnesses can load it directly.
 */

import { MADE_DROP } from './strangerFile.ts';

/** At most four add-ons run at once, so a set item keeps at most four. */
export const SET_ITEM_ADDONS_MAX = 4;

const ADDON_ID_RE = /^[a-z0-9.-]+$/;
const ADDON_DIAL_KEY_RE = /^[a-z][a-zA-Z0-9]{0,31}$/;

/** A MIDI controller binding target pointing at one dial of one add-on by its permanent made id. */
export interface AddonDialTarget {
  kind: 'addon';
  addon: string;
  dial: string;
}

/** Whether `v` is a valid permanent add-on `made.id` (1..80 small letters, digits, dots or dashes). */
export function isAddonId(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= MADE_DROP.id && ADDON_ID_RE.test(v);
}

/** Whether `v` is a valid add-on dial key (small letter, then letters or digits, at most 32). */
export function isAddonDialKey(v: unknown): v is string {
  return typeof v === 'string' && ADDON_DIAL_KEY_RE.test(v);
}

/**
 * Rebuild an add-on MIDI target from its own validated fields alone, or return
 * null so a bad binding in a stranger's map is dropped without disturbing the rest.
 */
export function cleanAddonTarget(raw: Record<string, unknown>): AddonDialTarget | null {
  if (!Object.hasOwn(raw, 'addon') || !Object.hasOwn(raw, 'dial')) return null;
  if (!isAddonId(raw.addon) || !isAddonDialKey(raw.dial)) return null;
  return { kind: 'addon', addon: raw.addon, dial: raw.dial };
}

/** Human-readable label for an add-on dial target when no shelf name is supplied. */
export function addonTargetLabel(t: AddonDialTarget): string {
  return `Add-on: ${t.addon} · ${t.dial}`;
}

/**
 * Clean a set item's `addons` list: keep valid unique made ids in order up to
 * `SET_ITEM_ADDONS_MAX`, counting invalid entries (`dropped`) and valid extras
 * past the limit (`over`) so `readItem` can warn in plain words.
 */
export function cleanSetItemAddons(raw: readonly unknown[]): { addons: string[]; dropped: number; over: number } {
  const seen = new Set<string>();
  const addons: string[] = [];
  let dropped = 0;
  let over = 0;
  for (const entry of raw) {
    if (!isAddonId(entry)) {
      dropped++;
      continue;
    }
    if (seen.has(entry)) continue;
    seen.add(entry);
    if (addons.length < SET_ITEM_ADDONS_MAX) addons.push(entry);
    else over++;
  }
  return { addons, dropped, over };
}
