/**
 * Which add-ons are on, and the doors that turn them on and off (PLAN 61c-1).
 *
 * An add-on is a stranger's script. Turning one on asks the show server first
 * (server/addons.js), because the guard its moves go through is there and so
 * is the licence; only then is the wall it runs behind loaded and raised
 * (src/addons/wall.ts). Between them this file only carries: the show's feed
 * in, the script's messages out, and the guard's answers back.
 *
 * A holder outside React, as outputsNow.ts is and for its reason: the remote
 * link is useRemote's, the feed is useShowFeed's, and the panel that will list
 * them (61c-2) is neither, all three under App(), which may not grow.
 *
 * With none on this is an empty list. The wall, the worker and the engine are
 * a separate file each and none is asked for, no message is sent, and the page
 * reports what it reported before: `npm run addons` holds all three.
 */
import type { RemoteMessage } from '../lib/remoteProtocol';
import type { Wall } from '../addons/wall';
import { ADDONS_MAX, endWords, seedOf, type AddonEnd } from '../addons/words';
import { registerAddonsDoor } from './addonsDoor.ts';

export type AddonAsk = {
  /** Its own short name, small letters, digits and dashes: what the server and its seed know it by. */
  id: string;
  /** Its name in its maker's words: shown, never trusted. */
  name: string;
  source: string;
  dials?: Record<string, number>;
  /** Optional explicit seed (e.g. `seedOf(made.id)`) so a shorter server id keeps the file's own luck. */
  seed?: number;
  /** Each declared dial's `[min, max]`, so live dial moves stay inside the file's own dials and ends. */
  dialBounds?: Record<string, readonly [number, number]>;
};
export type AddonNow = { id: string; name: string; state: 'starting' | 'on' | 'ended'; reason?: AddonEnd; words?: string };
/** What the show server says of them. */
export type AddonMessage = Extract<RemoteMessage, { type: 'addon-in' | 'addon-out' | 'addon-answer' | 'addon-feed' | 'addon-beat' }>;

/** How long the show server may take to say whether one may be on. It is this laptop. */
const ASKED_MS = 5000;

type Held = { now: AddonNow; ask: AddonAsk; wall: Wall | null; asked?: ReturnType<typeof setTimeout> };
const held = new Map<string, Held>();
let link: ((m: RemoteMessage) => void) | null = null;
let list: AddonNow[] = [];
const listeners = new Set<() => void>();
const tell = () => { list = [...held.values()].map((h) => h.now); for (const l of listeners) l(); };
const live = (h: Held | undefined): h is Held => !!h && h.now.state !== 'ended';

export const addonsNow = (): AddonNow[] => list;
export const addonsRunning = (): number => list.reduce((n, a) => n + (a.state === 'ended' ? 0 : 1), 0);
export function subscribeAddons(l: () => void): () => void { listeners.add(l); return () => { listeners.delete(l); }; }

/** One is over. Said to the server unless it was the one that said so. */
function over(h: Held, reason: AddonEnd, words = endWords(reason), told = false): void {
  if (!live(h)) return;
  clearTimeout(h.asked);
  h.wall?.stop();
  h.wall = null;
  h.now = { ...h.now, state: 'ended', reason, words };
  if (!told) link?.({ type: 'addon-off', addon: h.ask.id });
  tell();
}

/** Turn one on. Whether it came up is in the list, a moment later. */
export function addonOn(ask: AddonAsk): void {
  if (live(held.get(ask.id))) return;
  const h: Held = { ask, wall: null, now: { id: ask.id, name: ask.name, state: 'starting' } };
  // Counted before this one is in the list, and refused in the list, so that a press that did nothing says why.
  const full = addonsRunning() >= ADDONS_MAX;
  held.set(ask.id, h);
  if (full) return over(h, 'many', undefined, true);
  // No show server: the website. There is no guard there for its moves to go through.
  if (!link) return over(h, 'unsealed', undefined, true);
  h.asked = setTimeout(() => over(h, 'link'), ASKED_MS);
  tell();
  link({ type: 'addon-on', addon: ask.id });
}

async function raise(h: Held): Promise<void> {
  clearTimeout(h.asked);
  let raiseWall: typeof import('../addons/wall').raiseWall;
  try { ({ raiseWall } = await import('../addons/wall')); } catch { return over(h, 'engine'); }
  // Turned off while it was being fetched.
  if (!live(h) || h.wall) return;
  h.wall = raiseWall({
    source: h.ask.source, seed: h.ask.seed ?? seedOf(h.ask.id), dials: h.ask.dials, dialBounds: h.ask.dialBounds,
    say: (say) => link?.({ type: 'addon-say', addon: h.ask.id, say }),
    up: () => { h.now = { ...h.now, state: 'on' }; tell(); },
    ended: (reason, detail) => over(h, reason, endWords(reason, detail)),
  });
}

/** Update declared dials on a live or starting add-on without restarting its worker. */
export function setAddonDials(id: string, patch: Record<string, number>): void {
  const h = held.get(id);
  if (!live(h)) return;
  const next = new Map<string, number>(Object.entries(h.ask.dials ?? {}));
  for (const [k, v] of Object.entries(patch)) {
    if (typeof v === 'number' && Number.isFinite(v)) next.set(k, v);
  }
  h.ask = { ...h.ask, dials: Object.fromEntries(next) };
  h.wall?.dials(patch);
}

export function addonOff(id: string): void { const h = held.get(id); if (h) over(h, 'off'); }
/** The one switch. */
export function addonsOff(): void { for (const h of [...held.values()]) over(h, 'off'); }

/** What the show server said (useRemote). */
export function hearAddon(m: AddonMessage): void {
  if (m.type === 'addon-feed' || m.type === 'addon-beat') {
    const json = JSON.stringify(m.type === 'addon-feed' ? m.feed : m.beat);
    for (const h of held.values()) if (m.type === 'addon-feed') h.wall?.feed(json); else h.wall?.beat(json);
    return;
  }
  const h = held.get(m.addon);
  if (!live(h)) return;
  if (m.type === 'addon-answer') h.wall?.answer(JSON.stringify(m.answer));
  // The one answer to the server that is given although the server spoke: this can be about its last life. Put out there, and
  // turned off and on again here before the word came, it was on at the server and over here, and could not be turned on again.
  else if (m.type === 'addon-out') over(h, m.reason === 'licence' ? 'refused' : m.reason, m.reason === 'licence' ? endWords('refused', 'add-ons need ChromaGlass Home or Pro') : undefined);
  else if (m.ok) void raise(h);
  else over(h, 'refused', endWords('refused', m.words), true);
}

/** The link to the show server, or null when it is gone, and with it every add-on: their guard went too. */
export function setAddonsLink(send: ((m: RemoteMessage) => void) | null): void {
  link = send;
  if (!send) for (const h of [...held.values()]) over(h, 'link', undefined, true);
}

// Let addonShelf.ts reach these doors without pulling wall.ts's `.wasm?url` import into SSR bundles.
registerAddonsDoor({
  on: addonOn,
  off: addonOff,
  allOff: addonsOff,
  setDials: setAddonDials,
  now: addonsNow,
  running: addonsRunning,
  subscribe: subscribeAddons,
});

// `npm run addons` turns them on from here until there is a panel to press (61c-2). With `?debug` only, as the plate's other back doors.
if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')) {
  window.__cgAddons = { on: addonOn, off: addonOff, allOff: addonsOff, now: addonsNow };
}
