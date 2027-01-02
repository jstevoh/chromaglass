/**
 * Callback holder decoupling `src/app/addonShelf.ts` (and the desk/phone panels)
 * from `src/app/addonsNow.ts`'s dynamic import of `src/addons/wall.ts` (`?url`
 * wasm asset). `addonsNow.ts` registers the live runner on load; `addonShelf.ts`
 * calls through it, so SSR bundles like `npm run panelkinds` render `AddonsPanel`
 * without pulling in QuickJS's `.wasm?url` import. Zero imports of its own so
 * `node --experimental-strip-types` can load it directly from `addonsNow.ts`.
 */

export interface AddonDoorAsk {
  id: string;
  name: string;
  source: string;
  dials?: Record<string, number>;
  seed?: number;
  dialBounds?: Record<string, readonly [number, number]>;
}

export interface AddonDoorNow {
  id: string;
  name: string;
  state: 'starting' | 'on' | 'ended';
  reason?: string;
  words?: string;
  /** Plain-word status while running and held off a dial by the performer's hand (PLAN 61c-7). */
  waiting?: string;
}

export interface AddonsDoor {
  on: (ask: AddonDoorAsk) => void;
  off: (id: string) => void;
  allOff: () => void;
  setDials: (id: string, patch: Record<string, number>) => void;
  now: () => AddonDoorNow[];
  running: () => number;
  subscribe: (l: () => void) => () => void;
}

const EMPTY: AddonDoorNow[] = [];
const NOOP = () => {};
const NOOP_UNSUB = () => NOOP;

let door: AddonsDoor = {
  on: NOOP,
  off: NOOP,
  allOff: NOOP,
  setDials: NOOP,
  now: () => EMPTY,
  running: () => 0,
  subscribe: NOOP_UNSUB,
};

export function registerAddonsDoor(next: AddonsDoor): void {
  door = next;
}

export function getAddonsDoor(): AddonsDoor {
  return door;
}
