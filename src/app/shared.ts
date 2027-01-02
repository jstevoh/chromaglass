import { appPath } from '../lib/basePath';
import { type MusicSettings, DEFAULT_MUSIC_SETTINGS } from '../lib/musicTypes';
import { findPreset, PRESETS } from '../presets';
import { RIG_KEYS } from '../lib/lookFade';
import { stream } from '../lib/rng';
import { openingPool, pickLook } from '../lib/lookPick';
import { isPackLocked } from '../lib/tierGates';
import { isDesktopApp } from '../lib/platform';
import type { VisualizerSettings } from '../types';

/**
 * What App and its hooks both read (PLAN 19ai-8): the look the page opens on,
 * the shapes of an armed look and the wall's look, and the keys the sound and
 * the room camera are kept under.
 */
export const MUSIC_SETTINGS_KEY = 'chromaglass-music-settings';

export function loadMusicSettings(): MusicSettings {
  try {
    const raw = localStorage.getItem(MUSIC_SETTINGS_KEY);
    if (raw) return { ...DEFAULT_MUSIC_SETTINGS, ...JSON.parse(raw) };
  } catch { /* fall through */ }
  return { ...DEFAULT_MUSIC_SETTINGS };
}

export type AudioSource = 'none' | 'microphone' | 'system' | 'file' | 'simulated' | 'drone' | 'daw';

export const AUDIO_INPUT_KEY = 'chromaglass-audio-input';

/**
 * Where the show is listening, for as long as this tab lives.
 *
 * It used to open the microphone on load, every load, which meant a permission
 * prompt in front of the plate before anyone had asked for one. Then the choice
 * was remembered in `localStorage` and came back with every launch, and a first
 * visit's first click started the band on its own, so the Sound panel's Source
 * opened on Mic or Band and not on Off (the owner, 2026-10-22: the source is
 * None whenever the app opens). It is `sessionStorage` now: a new tab or a
 * relaunched app opens on Off whatever look loads, and the pick still survives a
 * reload of the tab, which a gig has to be able to do without losing the input.
 * Nothing is opened on its own: the microphone comes back only if the browser
 * already says permission is granted (so no prompt appears), and anything else
 * waits for a click.
 */
export const AUDIO_SOURCE_KEY = 'chromaglass-audio-source';

/**
 * The Mac app's kept System audio (PLAN 14y-2), in `localStorage`, so it
 * outlives the app: '1' while System audio is the source, gone otherwise.
 *
 * 14y opens every launch on Off, because a Mic or a Band that came back by
 * itself was a device opened, or a band playing, that nobody asked for. The
 * owner, 2026-11-10, after the Mac app came back from an update on Off in
 * the middle of a stream rehearsal: "I shouldn't have to click the system
 * audio ever." System audio in the Mac app asks for nothing at open (macOS
 * asks once, the first time, and remembers), plays nothing and is what a
 * live stream is run with, so it is kept across launches (the only other is
 * the Microphone, MAC_MICROPHONE_KEY below), and only in
 * the Mac app: in a browser it is a tab picker, which may never open itself.
 * Its own key, not AUDIO_SOURCE_KEY's: a pick an older version left in
 * `localStorage` under that one must still not come back (`npm run opensource`).
 */
export const MAC_SYSTEM_AUDIO_KEY = 'chromaglass-mac-system-audio';

/**
 * The Mac app's kept Microphone (PLAN 14g-1), in `localStorage` as the System
 * audio above and for the same reason: there while Microphone is the source,
 * gone at any other pick, Off included. A show in a room hears the desk
 * through an audio interface, and an app that quit in the middle of one came
 * back with the interface still chosen in the picker and the source on Off,
 * so the plate went deaf until somebody noticed. 14y's rule stands for
 * everything else: only what was live when the app closed comes back, and a
 * browser, where the microphone is a prompt, never opens it by itself.
 *
 * It holds the input's id and its name, not a '1', because an interface that
 * is not plugged in at launch has to be named in the warning, and WebKit
 * names no input before one is open.
 */
export const MAC_MICROPHONE_KEY = 'chromaglass-mac-microphone';

/** Keeps System audio for the next launch of the Mac app, or lets it go. Does nothing in a browser. */
export function keepMacSystemAudio(on: boolean): void {
  if (!isDesktopApp()) return;
  try {
    if (on) localStorage.setItem(MAC_SYSTEM_AUDIO_KEY, '1');
    else localStorage.removeItem(MAC_SYSTEM_AUDIO_KEY);
  } catch { /* private */ }
}

/**
 * Music took over from what the Mac app was hearing. It starts without going
 * through the source handler, so for a while a track played after the
 * microphone left the microphone kept, and the next launch opened it.
 */
export function letMacSourceGo(): void {
  keepMacSystemAudio(false);
  keepMacMicrophone(null);
}

/** Keeps the microphone for the next launch of the Mac app, or with null lets it go. Does nothing in a browser. */
export function keepMacMicrophone(mic: { id: string; name: string } | null): void {
  if (!isDesktopApp()) return;
  try {
    if (mic) localStorage.setItem(MAC_MICROPHONE_KEY, JSON.stringify(mic));
    else localStorage.removeItem(MAC_MICROPHONE_KEY);
  } catch { /* private */ }
}

/** The microphone the Mac app closed on (with an id, only if it is that one), or null. */
export function keptMacMicrophone(id?: string): { id: string; name: string } | null {
  if (!isDesktopApp()) return null;
  try {
    const mic = JSON.parse(localStorage.getItem(MAC_MICROPHONE_KEY) ?? 'null') as { id?: unknown; name?: unknown } | null;
    if (typeof mic?.id !== 'string' || (id !== undefined && mic.id !== id)) return null;
    return { id: mic.id, name: typeof mic.name === 'string' ? mic.name : '' };
  } catch { return null; }
}

/**
 * The room camera lives outside the settings: a preset carries how hard the
 * room drives the plate, never whether a camera is switched on or which one.
 * Loading someone else's look should not open your camera.
 */
export const SCENE_ON_KEY = 'chromaglass-scene-on';

/**
 * The look the app opens on.
 *
 * It was Classic every time, which is a fine look and a poor introduction:
 * the plate can do thirty other things and the first one anybody saw was
 * always the same one. Chosen once per load rather than per render, because
 * "the look you arrived on" should not change under you when React re-renders.
 *
 * Macro looks are left out — a closeup of one bead is a strange first
 * impression of a light show — and `?look=<id>` pins it, which is how the
 * harnesses stay deterministic without the app having to be boring.
 *
 * The pick is the show's `show.opening` stream (lib/rng.ts), so it is still a
 * different look most nights and the same look on the same `?seed=`: the
 * look a render opens on is part of the film.
 */
export const OPENING_LOOK: string = (() => {
  try {
    const asked = new URLSearchParams(window.location.search).get('look');
    const named = asked ? findPreset(asked) : undefined;
    if (named) return named.id;
  } catch { /* no window: the default below */ }
  // Never an art pack's look (lib/lookPick.ts): the licence that says whether
  // this copy has the pack is not read yet when the first look is chosen, and
  // a first impression is the liquid, not the sheets laid on it, nor gels, card
  // or a slit-scan camera (openingPool).
  return pickLook(openingPool(PRESETS), stream('show.opening').float, { locked: (pack) => !!pack })?.id ?? 'classic';
})();

/**
 * A random shipped look, as the phone's Surprise me and a new song in "New
 * preset" mode pick one: weighted so an art pack counts as one choice, not as
 * each of its looks, never a pack this copy does not have, and not the liquid
 * now on the plate or one picked lately (lib/lookPick.ts, PLAN 45a-13).
 */
export const randomLook = (currentId: string | null, rand: () => number) =>
  pickLook(PRESETS, rand, { currentId, locked: isPackLocked });

/**
 * What the wall shows while the desk builds on a copy (PLAN.md 8b): the look
 * as it was when Preview took the desk off the wall, or as Send to wall last
 * left it, and the counters the wall's engine had seen, so that the desk's
 * clears and seeds on the copy are not replayed on the wall.
 */
export interface WallLook {
  settings: VisualizerSettings;
  /** Where a Send to wall's fade is taking `settings`; Live mid-fade puts the desk there, not halfway. */
  target: VisualizerSettings | null;
  presetId: string | null;
  /** The look a cast receiver lays (`activePresetId`, which also names an edited look). */
  castPresetId: string | null;
  presetSeq: number;
  seedCount: number;
  clearTrigger: number;
  drainTrigger: number;
  spinFlick: { seq: number; layer: number } | undefined;
  /** The back plate's own look on the wall (16a), which a Send back on the copy does not change. */
  backLook: { id: string; name: string; leaving?: boolean } | null;
  /** The saved look the desk had open, so Live's Save over writes the look that is open. */
  docId: string | null;
  plate: { contract: number[] | null; injectStyles: string[]; liquids: string[] } | null;
}

/**
 * What Go will send: a look (built-in or saved) with any controls a set item
 * lays on top, or a stage sequence. `item` is the set item it came from, when
 * it came from one, so the desk can light that row and not every row that
 * happens to hold the same look.
 */
export interface ArmedLook {
  id: string;
  name: string;
  settings: Partial<VisualizerSettings>;
  item?: string;
  /** Its own fade, seconds; absent, the desk's. */
  fade?: number;
  /** The strip the desk shows while it is live. */
  rides?: (keyof VisualizerSettings)[];
  /** Add-ons (by permanent made id) this set item turns on while it is live. */
  addons?: string[];
  /** A stage sequence to start rather than a look to send. */
  sequence?: string;
}

/** Detect which preset (if any) matches the current settings (ignoring room RIG_KEYS). */
export function detectActivePreset(settings: VisualizerSettings): string | null {
  for (const preset of PRESETS) {
    const ps = preset.settings;
    const match = Object.keys(ps).filter(key => !RIG_KEYS.has(key as keyof VisualizerSettings)).every(key => {
      const pv = (ps as Record<string, unknown>)[key];
      const sv = (settings as unknown as Record<string, unknown>)[key];
      if (typeof pv === 'object' && pv !== null) return JSON.stringify(pv) === JSON.stringify(sv);
      return pv === sv;
    });
    if (match) return preset.id;
  }
  return null;
}

export const hasAccountOrLicenseUI =
  Boolean(import.meta.env.VITE_FIREBASE_API_KEY) ||
  import.meta.env.VITE_FIREBASE_HOSTED_SITE === '1' ||
  (typeof window !== 'undefined' &&
    (Boolean((window as unknown as { __CHROMAGLASS_NATIVE__?: unknown }).__CHROMAGLASS_NATIVE__) ||
      new URLSearchParams(window.location.search).get('tierGates') === '1'));

export const isProfileRoute = () =>
  typeof window !== 'undefined' &&
  (/^\/(profile|account|unsubscribe)\/?$/i.test(appPath()) ||
    new URLSearchParams(window.location.search).has('profile') ||
    new URLSearchParams(window.location.search).has('unsubscribe'));
