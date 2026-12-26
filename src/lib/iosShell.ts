/**
 * What the iPhone and iPad app can do for the page that a browser cannot.
 *
 * The other half is `ios/App/App/ShowShell.swift`, and the reasons are there:
 * a remote on a plain-http network gets no wake lock from a browser, and a
 * page has no way to look round a network at all. Android's shell has neither
 * call, and the website has no shell, so everything here is asked of the iOS
 * app alone and answers "no" anywhere else.
 */
import { isAndroidApp, isPhoneApp } from './appLink';

const PLUGIN = 'ShowShell';

type NativePromise = (plugin: string, method: string, options: unknown) => Promise<unknown>;

/** True inside the iPhone and iPad app, where `ShowShell` answers. */
export const isIosApp = (): boolean => isPhoneApp() && !isAndroidApp();

async function ask(method: string, options: unknown): Promise<unknown> {
  const cap = (window as unknown as { Capacitor?: { nativePromise?: NativePromise } }).Capacitor;
  if (typeof cap?.nativePromise !== 'function') throw new Error('no native shell');
  return cap.nativePromise(PLUGIN, method, options);
}

/** How many parts of the page want the screen on now. */
let holders = 0;

/**
 * Tell the app whether the screen should stay on, from how many want it.
 *
 * Counted, because iOS keeps one switch for the whole app while a page may
 * have two parts holding it: the first to let go must not put out the other's
 * screen. Said even when the answer is "no", because the switch belongs to the
 * app and outlives the page: leaving the remote for the form is a new page
 * with a count of nought, and without a word the form would stay lit all night.
 */
const tellScreen = (): Promise<boolean> =>
  ask('keepAwake', { on: holders > 0 }).then(() => true, () => false);

/** Hold the screen on, or with `want` false only say that this part does not. Returns the letting go. */
export function holdScreen(want: boolean, onHeld: (held: boolean) => void): () => void {
  let alive = true;
  if (want) holders += 1;
  void tellScreen().then((ok) => { if (alive) onHeld(want && ok); });
  return () => {
    alive = false;
    if (!want) return;
    holders -= 1;
    void tellScreen();
  };
}

/** A show answering on this network. `id` is the show's own, the same from one night to the next. */
export interface FoundShow {
  name: string;
  id: string;
  /** `192.168.1.20:3000`, an address that has just answered. */
  address: string;
}

export interface FoundShows {
  shows: FoundShow[];
  /** iOS is not letting the app look: Local Network is off for it in Settings. */
  denied: boolean;
}

/** Look round the network once, for about `ms`. Never throws: no shell, or a failed look, is nothing found. */
export async function findShows(ms = 2500): Promise<FoundShows> {
  if (!isIosApp()) return { shows: [], denied: false };
  try {
    const got = await ask('findShows', { ms }) as Partial<FoundShows> | null;
    const shows = (Array.isArray(got?.shows) ? got.shows : [])
      .filter((s) => typeof s?.name === 'string' && typeof s.id === 'string' && typeof s.address === 'string');
    return { shows, denied: got?.denied === true };
  } catch {
    return { shows: [], denied: false };
  }
}
