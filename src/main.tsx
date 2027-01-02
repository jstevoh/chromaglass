import {StrictMode, Component, lazy, Suspense, useEffect, useLayoutEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './index.css';
import { install as installCrashLog, record as crashRecord } from './lib/crashLog';
import { isPhoneApp } from './lib/appLink';
import { SHOW_PATH, isLandingAddress } from './lib/showPath';
import { BASE, at, appPath } from './lib/basePath';
import { macAppLicensed, macDrawsPlate } from './lib/macApp';
import { tabHandoff } from './lib/oneTabSignIn';
import { requestGpuEarly } from './gpu/device';
import { workerEngineAsked } from './lib/engineAddress';
import { installIntro, introOut } from './lib/intro';
import {
  formatLoadingLine,
  getNetworkConnection,
  readBytesReceived,
  staleWaitMs,
} from './loadingProgress';
import { installTitleTips } from './lib/titleTips';
import { startHandoverWriter, takeHandoverKit, type HandoverBridge } from './lib/handoverKit';
import { APP_VERSION } from './lib/appVersion';
import {
  isSignedInCached,
  hasEmailSignInLink,
  getPendingEmail,
  hasValidLicenseSync,
  hasStoredLicenseCandidateSync,
  verifyStoredLicenseOnLoad,
  requiresDesktopSignInSync,
  requiresPaidLicenceSync,
  stripEmailSignInParams,
  clearPendingEmail,
} from './lib/authFlag';

// The black box, first: whatever goes wrong from here on has a line
// (docs/crash-plan.md).
installCrashLog();

const params = new URLSearchParams(window.location.search);
// A TV at home (PLAN 12-tv): `/tv` on the laptop's show server plays the
// show's picture as video, with no visualizer and no GPU of its own.
const tv = /^\/tv\/?$/.test(appPath());
const lamp = params.has('lamp');
const show = !params.has('remote') && !params.has('cast') && !params.has('tvlink') && !params.has('tvear') && !params.has('guest') && !params.has('signInFor') && !tv && !lamp;
// The intro `index.html` painted, listened to from here on: a key or a press
// on it takes it away, and the plate's first frame does (lib/intro.ts).
installIntro(show);
// Every `title=` waits the app's hover delay, not the browser's (PLAN.md 8j-3);
// here rather than in App so the landing page and sign-in get it too. The
// remote and the cast page are for a phone or a wall and keep what they have.
if (show) installTitleTips(document);
// The phone loads only the control surface — no visualizer, no solver.
const Root = tv
  ? lazy(() => import('./components/TvDisplay'))
  : lamp
  ? lazy(() => import('./components/LampStage'))
  : params.has('remote')
  ? lazy(() => import('./components/RemoteControl'))
  // A guest's pad (PLAN 14m-guest): three hands and no desk, so none of the desk is sent.
  : params.has('guest')
  ? lazy(() => import('./components/phone/GuestPad'))
  : params.has('cast')
    ? lazy(() => import('./components/CastDisplay'))
    // The page a TV sends the player to, to link it to their account by a code
    // (PLAN.md 12-tv-signin). Its own sign-in, no engine.
    : params.has('tvlink')
      ? lazy(() => import('./components/phone/TvLink'))
      // The phone app's TV-ear page: listens for a TV on the home Wi-Fi and
      // sends eight numbers describing the sound thirty times a second. No engine.
      : params.has('tvear')
        ? lazy(() => import('./components/phone/PhoneTvEar'))
      // What the Mac app's sign-in tab passes through on its way to Google or
      // Apple (PLAN.md 23.17f-4). The name is HOSTED_SIGN_IN_PARAM's, spelled out
      // so the first look at the address pulls no sign-in code in.
      : import.meta.env.VITE_FIREBASE_API_KEY && params.has('signInFor')
        ? lazy(() => import('./components/HostedSignIn'))
        : lazy(() => import('./App'));

const LazySignIn = import.meta.env.VITE_FIREBASE_API_KEY
  ? lazy(() => import('./components/SignInScreen'))
  : null;
const LazyLicenseGate = lazy(() => import('./components/LicenseGate'));
const LazyAppLicenceGate = lazy(() => import('./components/AppLicenceGate'));
// The page a first visit meets before the sign-in (PLAN.md 34a). Its own chunk,
// with no Firebase and no engine in it.
const LazyLanding = lazy(() => import('./components/Landing'));
/**
 * Does this visit meet the landing page?
 *
 * A visitor who must sign in meets it first wherever they arrive (PLAN.md
 * 34a), except at the show's own address, `/show`, which asks at once. One
 * who need not sign in meets it at the site's own address, `/` with no app
 * word in its query (lib/showPath.ts): the owner's choice, 2026-10-24, after
 * the page came up only for a signed-out visit and the owner, signed in,
 * kept getting the plate at chromaglass.art. A shared look, the profile or
 * the remote still open the app for them.
 *
 * Never the iPhone app (whose first screen is the plate), a desktop launch
 * that asks for a licence, a build with no sign-in (the Mac app's show
 * server, the harnesses), or a visit part way through signing in. Play moves
 * the address from `/` to `/show` before the sign-in opens, so Google's and
 * Apple's redirect and the emailed link come back to the show; a redirect
 * still pending (one started before this change) skips the page too.
 */
function landingFirst(mustSignIn: boolean): boolean {
  // A page that is not the show (a phone's remote, a cast window, a guest's page, the
  // page a TV sends its owner to, the one the Mac app's sign-in passes through) is never
  // for the webpage, whatever its address. This was left to isLandingAddress's list of
  // words, a second list of the same pages, and `tvlink` and `signInFor` were never added
  // to it: on 2026-12-25 both live channels drew the webpage over the TV's page, and the
  // Mac's sign-in page never opened Google. One list decides now, `show`'s above.
  if (!show) return false;
  if (!LazySignIn || isPhoneApp() || requiresDesktopSignInSync() || hasEmailSignInLink()) return false;
  try { if (sessionStorage.getItem('chromaglass-redirect-pending') === '1') return false; } catch { /* no session storage: the page is shown */ }
  const { search } = window.location;
  const pathname = appPath();
  if (pathname.replace(/\/$/, '') === SHOW_PATH) return false;
  return mustSignIn || isLandingAddress(pathname, search);
}

/**
 * The app's chunks and the GPU, for a visit whose first screen is the show.
 *
 * The GPU is asked for now, while the app's chunks are still downloading:
 * Chromium's start of it takes seconds on a cold Mac, and was waiting for
 * them (gpu/device.ts). Not for the remote, which draws no plate, nor a
 * cast, which mirrors the show's canvas when it can and asks for its own
 * GPU only when it cannot.
 *
 * Not at the webpage's address either (PLAN.md 14v-9). There the GPU's start
 * held the webpage's whole thread while a visitor was reading it (on CI's
 * Mac 0.6 to 4.5 s, `npm run startup`'s "held" line) for a show they might
 * never open, and the app's 590 kB came down beside the webpage's pictures
 * (the page's preload script, vite.config.ts). The webpage asks for the app
 * once it has loaded, when the line is free, and Play asks for the GPU.
 */
/*
  The GPU asked for early, unless the Mac app draws this page's plate on Metal
  (PLAN 13-native-6c, the wall). Under View → Plate Drawn by Metal the wall
  plate's engine runs in the app's Dawn helper and never starts on the page,
  so no stage here ever takes the early answer: the page held a WebGPU
  adapter and device of its own, on the GPU the helper draws with, for a
  plate it does not draw. `npm run metalpage` counted it: one adapter asked
  with the app's door on the page, none after this. A plate the page does
  still draw there (the Design desk's Preview) asks when it mounts, as every
  request after the first does (`gpu/device.ts`).

  Nor under `?engine=worker` (13-native-6c-6), for the same reason: the
  wall's engine runs in a web worker and asks for its own device there, since
  a device cannot cross to it. `npm run metalpage` counted the page's asks
  there: one before this, none after. The early ask was for the page's thread
  waiting on Chromium's GPU start while the app's code arrived; under the
  worker that wait is the worker's, off the page's thread, and the page asking
  anyway held its thread for a device it then kept and never used. Whether
  the page's ask warmed the GPU for the worker's own (a cold Mac's start) is
  not measured: PLAN 13-native-6c-6's note.
*/
const askGpuEarly = () => { if (!macDrawsPlate() && !workerEngineAsked()) requestGpuEarly(); };
type PreloadWindow = Window & { __cgPreloadApp?: () => void };
const preloadApp = () => (window as PreloadWindow).__cgPreloadApp?.();
const meetsLanding = landingFirst(false);
if (show && !meetsLanding) {
  askGpuEarly();
  preloadApp();
} else if (lamp) {
  askGpuEarly();
} else if (meetsLanding) {
  /*
    Once the webpage is drawn: its own chunk in and run, and the pictures it
    shows at once arrived (the looks further down load lazily, a film only to
    its first frame). Not the page's `load` event, which once the app's
    preloads had gone came before the webpage's chunk had even run, and asked
    for the app ahead of the pictures it was meant to wait for (`npm run
    loadtime` 4b). Four seconds at most: a picture that never arrives does not
    keep the show from being ready behind it.
  */
  const until = performance.now() + 4000;
  const drawn = () => {
    const page = document.querySelector('[data-cg-landing]');
    const shown = page ? [...page.querySelectorAll<HTMLImageElement | HTMLVideoElement>('img:not([loading=lazy]), video')] : [];
    return !!page && shown.every((m) => (m instanceof HTMLImageElement ? m.complete : m.readyState >= 2));
  };
  const wait = () => {
    if (drawn() || performance.now() > until) {
      if ('requestIdleCallback' in window) requestIdleCallback(preloadApp, { timeout: 1000 }); else setTimeout(preloadApp, 100);
    } else setTimeout(wait, 100);
  };
  wait();
  /*
    A hand on its way to Play: a pointer over it, or the keyboard's focus on
    it. Its start of the GPU takes 1.8 to 4.3 s on CI's cold Mac (`npm run
    startup`'s adapter and device lines), so the moment before the press is
    worth having, for a visitor whose Play opens the show rather than the
    sign-in. The thread it holds is the webpage's own, but the hero's slides
    and a scroll are the compositor's and keep moving.
  */
  const reaching = (e: Event) => {
    if (!(e.target instanceof Element) || !e.target.closest('[data-cg-landing-play]')) return;
    preloadApp();
    if (isSignedInCached() || hasValidLicenseSync()) askGpuEarly();
  };
  document.addEventListener('pointerover', reaching, { passive: true });
  document.addEventListener('focusin', reaching);
}

// Installable: the service worker is what lets Chrome and Edge offer
// "Install app", for a dock icon and a window with no browser chrome. Only
// on a built site: the dev server's modules must never be cached. Not in the
// iPhone app, whose files are already on the phone (lib/appLink.ts): a worker
// there would only be a second copy that can go stale.
if (import.meta.env.PROD && 'serviceWorker' in navigator && !isPhoneApp()) {
  // Each channel's worker is scoped to its own base (PLAN.md 13-train-5):
  // Stable's at `/`, Latest's at `/latest/`. The browser hands a page to the
  // registration with the longest matching scope, so Latest's pages are
  // Latest's worker's alone, and Stable's worker steps around /latest/
  // itself (public/sw.js) for the first visit before Latest's is installed.
  window.addEventListener('load', () => { navigator.serviceWorker.register(at('/sw.js'), { scope: BASE, updateViaCache: 'none' }).catch(() => { /* http on a LAN address: no worker, no harm */ }); });
}

/**
 * Confirm the server actually answers before throwing away offline caches.
 *
 * On a venue Wi-Fi router with no internet `navigator.onLine` can stay true,
 * and `public/sw.js` answers `/` from its own cache when the network is down.
 * The `cg-online-check` query parameter bypasses the service worker so this
 * only succeeds when a live copy of the site can be fetched.
 */
async function canReachIndex(): Promise<boolean> {
  if (!navigator.onLine) return false;
  try {
    const res = await fetch(`${BASE}?cg-online-check=${Date.now()}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    return res.ok && ct.includes('text/html');
  } catch {
    return false;
  }
}

/**
 * Throw away everything this origin has stored about the app — the service
 * worker and its caches — and come back on a clean copy.
 *
 * Once per session, tracked in sessionStorage: if a clean copy still cannot
 * start, reloading again would only produce the same black screen forever,
 * and the message below is more use than another attempt. Never runs while
 * offline or unreachable (PLAN 14h): wiping caches without a live network
 * would destroy a working offline show and leave the browser stranded.
 */
const RESET_ONCE = 'chromaglass-recovered';
/** Whether a cache belongs to this build's channel: `chromaglass-…` at `/`, `chromaglass@latest-…` at `/latest/`. */
function ownCache(key: string): boolean {
  const tag = BASE.replace(/^\/|\/$/g, '').replace(/\//g, '-');
  return tag ? key.startsWith(`chromaglass@${tag}-`) : !key.includes('@');
}
async function startOver(): Promise<boolean> {
  if (sessionStorage.getItem(RESET_ONCE) === '1') return false;
  if (!(await canReachIndex())) return false;
  sessionStorage.setItem(RESET_ONCE, '1');
  try {
    // Only this channel's worker and caches. Stable and Latest share one
    // origin, so "everything this origin has stored" would also take the
    // other channel's offline copy, which may be the one a show is running
    // on in another tab. The cache names say whose they are (public/sw.js).
    if ('serviceWorker' in navigator) {
      const ours = new URL(BASE, location.origin).href;
      for (const reg of await navigator.serviceWorker.getRegistrations()) if (reg.scope === ours) await reg.unregister();
    }
    if ('caches' in window) {
      for (const key of await caches.keys()) if (ownCache(key)) await caches.delete(key);
    }
  } catch { /* private window, or storage refused: the reload is still worth a try */ }
  location.reload();
  return true;
}

/**
 * The page opened at an address on the Wi-Fi rather than at localhost (PLAN
 * 14m-lan). Browsers give WebGPU only to a secure page, which is https or the
 * machine's own name, so the laptop's own page opened at its Wi-Fi address
 * (`http://192.168.1.5:3000/`) cannot start at all: what it said was the
 * bare "GPUTextureUsage is not defined" of the first shader module. The show
 * server also hands the display key only to localhost, so even in a browser
 * told to treat the address as secure that page could not link phones. The
 * way out is the same page at localhost on the same port, said in plain words.
 * A network display at a Wi-Fi address meets the same wall; its way out is the
 * https address the show server now prints for it (PLAN 14m-https). Null on a
 * secure page, where the failure is something else.
 */
function insecureAddress(): { local: string; cast: boolean } | null {
  if (typeof window === 'undefined' || window.isSecureContext) return null;
  const { hostname, port, search } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') return null;
  // A network display (`?cast=true`) is another machine: its localhost is not
  // the laptop, so it is sent to the https address instead, not to its own localhost.
  return { local: `http://localhost${port ? `:${port}` : ''}/`, cast: new URLSearchParams(search).has('cast') };
}

/**
 * Anything that stops the app rendering shows up here.
 *
 * The app is one lazy import behind a `<Suspense>` whose fallback is a black
 * rectangle the size of the window. Without this, a chunk that fails to load
 * leaves that rectangle up for good and says nothing — which is what a blank
 * screen on the live site was. A failed chunk is nearly always a stale cache,
 * so the first move is to clear it and come back; the message is for when
 * that has already been tried.
 */
class Boot extends Component<{ children: any }, { failed: any; recovering: boolean }> {
  state = { failed: null as any, recovering: false };
  static getDerivedStateFromError(failed: any) { return { failed, recovering: false }; }
  componentDidCatch(failed: any) {
    // Chunk-load failures are the recoverable kind: the code the page was
    // told to fetch is not there any more.
    const chunk = /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(String(failed?.message ?? ''));
    // The whole app is down: the box's line for it, read on the next load.
    crashRecord('fatal', 'react', `${chunk ? 'a chunk would not load: ' : ''}${String(failed?.message ?? failed)}${failed?.stack ? `\n${String(failed.stack).split('\n').slice(1, 4).join('\n')}` : ''}`);
    if (chunk) {
      this.setState({ recovering: true });
      void startOver().then(reloading => { if (!reloading) this.setState({ recovering: false }); });
    }
  }
  render() {
    const { failed, recovering } = this.state;
    if (!failed) return this.props.children;
    return (
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-black px-6 text-center">
        <p className="text-[15px] text-white/90">
          {recovering ? 'Clearing a stale copy and reloading…' : 'ChromaGlass could not start.'}
        </p>
        {!recovering && (
          <>
            <p className="max-w-md text-[13px] leading-relaxed text-white/50">{String(failed?.message ?? failed)}</p>
            {insecureAddress() && (
              <p className="max-w-md text-[13px] leading-relaxed text-white/80" data-testid="boot-insecure">
                This page was opened at a Wi-Fi address, and browsers run the GPU only on a secure page (https, or the computer's own localhost).{' '}
                {insecureAddress()!.cast ? (
                  'A network display opens the https address the show server prints instead, and accepts its warning once.'
                ) : (
                  <>On the laptop running the show, open <a className="font-mono underline" href={insecureAddress()!.local}>{insecureAddress()!.local}</a> instead.</>
                )}
              </p>
            )}
            <button
              onClick={() => { sessionStorage.removeItem(RESET_ONCE); void startOver(); }}
              className="rounded-md border border-white/20 px-4 py-2 text-[13px] text-white/90 transition-colors hover:bg-white/10"
            >
              Clear the cache and reload
            </button>
          </>
        )}
      </div>
    );
  }
}

/**
 * The black rectangle, with a way out of it.
 *
 * A chunk that rejects is caught above. A chunk that simply never arrives is
 * not an error and never will be, so after 8 s with no bytes arriving (or 24 s
 * when `navigator.connection` reports a slow link) this stops being a blank
 * screen and starts being a button. While resources keep finishing, the loading
 * line shows the bytes received so far and resets the stall timer.
 */
function Loading() {
  const [bytes, setBytes] = useState(() => readBytesReceived());
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    let lastBytes = readBytesReceived();
    let lastProgressAt = performance.now();
    setBytes(lastBytes);

    let timer = 0;
    let poll = 0;
    let observer: PerformanceObserver | null = null;
    const conn = getNetworkConnection();

    const stopWatching = () => {
      window.clearTimeout(timer);
      window.clearInterval(poll);
      observer?.disconnect();
      try {
        conn?.removeEventListener?.('change', schedule);
      } catch { /* ignore */ }
    };

    const schedule = () => {
      window.clearTimeout(timer);
      const limit = staleWaitMs(conn);
      const wait = Math.max(0, lastProgressAt + limit - performance.now());
      timer = window.setTimeout(() => {
        const current = readBytesReceived();
        if (current > lastBytes) {
          lastBytes = current;
          lastProgressAt = performance.now();
          setBytes(current);
          schedule();
          return;
        }
        if (performance.now() - lastProgressAt >= staleWaitMs(conn) - 20) {
          stopWatching();
          setSlow(true);
        } else {
          schedule();
        }
      }, wait);
    };

    const checkProgress = () => {
      const current = readBytesReceived();
      if (current > lastBytes) {
        lastBytes = current;
        lastProgressAt = performance.now();
        setBytes(current);
        schedule();
      }
    };

    schedule();
    poll = window.setInterval(checkProgress, 250);
    if (typeof PerformanceObserver !== 'undefined') {
      try {
        observer = new PerformanceObserver(checkProgress);
        observer.observe({ type: 'resource', buffered: false });
      } catch {
        observer = null;
      }
    }
    try {
      conn?.addEventListener?.('change', schedule);
    } catch { /* connection change events unsupported */ }

    return stopWatching;
  }, []);

  const line = formatLoadingLine(bytes);
  // The intro sits over this rectangle, so keep its line updated until it is
  // adopted into the plate, and dismiss it when the stale-copy button appears.
  // A layout effect, not a plain one: a plain effect runs after the browser
  // has painted, so for one frame the intro said one count and the line under
  // it another (intro check 8b read "991 kB" over "2.9 MB" at 111 ms). Written
  // before the paint, the two always say the same number.
  useLayoutEffect(() => {
    if (slow) {
      introOut('slow');
      return;
    }
    const sub = document.querySelector<HTMLElement>('#cg-intro:not(.cg-in-plate):not(.cg-out) .cg-sub');
    if (sub) sub.textContent = line;
  }, [slow, line]);
  /*
    The mark under it too (the owner, 2026-11-14: "add the logo to the
    loading screen"): once the intro has gone for a slow download this is
    what a phone shows, and it was a black rectangle with a line of grey.
    The intro's own pictures, already in the browser's cache from the first
    paint, so it costs no download.
  */
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-4 bg-black px-6 text-center" data-testid="app-loading">
      <div className="relative h-24 w-24" aria-hidden="true">
        <img src={at('/intro-burst.svg')} alt="" className="absolute inset-0 h-full w-full" />
        <img src={at('/intro-hub.svg')} alt="" className="absolute" style={{ left: '31.43%', top: '31.43%', width: '37.14%', height: '37.14%' }} />
      </div>
      <img src={at('/intro-name.svg')} alt="ChromaGlass" className="h-7 w-auto" />
      {!slow && <p className="font-mono text-[12px] whitespace-nowrap text-white/60" data-testid="app-loading-line">{line}</p>}
      {slow && (
        <>
          <p className="text-[13px] text-white/50">Still loading. A stale cached copy can do this.</p>
          <button
            onClick={() => { sessionStorage.removeItem(RESET_ONCE); void startOver(); }}
            className="rounded-md border border-white/20 px-4 py-2 text-[13px] text-white/90 transition-colors hover:bg-white/10"
          >
            Clear the cache and reload
          </button>
        </>
      )}
    </div>
  );
}

const orSignIn = () => (hasValidLicenseSync() || isSignedInCached() ? 'app' : 'signin');

/**
 * The Mac app, and a browser on its server: the show opens on a Home or Pro
 * key and on nothing less (PLAN.md 23.17d, components/AppLicenceGate.tsx). A
 * licensed launch never sees the gate, not even for a frame: the key the app's
 * shell verified at launch is read here, synchronously.
 */
function PaidGate() {
  // The browser tab the app's window sent a sign-in to always meets the gate,
  // which asks for that sign-in (PLAN.md 23.17f). Once one hand-off had left a
  // key in this browser's storage, the next tab opened a whole second show here
  // instead, and the window waited for a sign-in nobody was asked for.
  const [phase, setPhase] = useState<'app' | 'verifying-license' | 'gate'>(() =>
    tabHandoff() ? 'gate' : macAppLicensed() ? 'app' : hasStoredLicenseCandidateSync() ? 'verifying-license' : 'gate');
  // A key in this browser's storage is checked against its signature before
  // anything is drawn, so a licensed start shows the loading screen for that
  // moment and never the gate (`npm run tiers` 7).
  useEffect(() => {
    if (phase !== 'verifying-license') return;
    let cancelled = false;
    void verifyStoredLicenseOnLoad()
      .then(() => { if (!cancelled) setPhase(macAppLicensed() ? 'app' : 'gate'); })
      .catch(() => { if (!cancelled) setPhase('gate'); });
    return () => { cancelled = true; };
  }, [phase]);
  if (phase === 'app') return <Root />;
  if (phase === 'verifying-license') return <Loading />;
  return <LazyAppLicenceGate onUnlocked={() => setPhase('app')} />;
}

function Gate() {
  return show && requiresPaidLicenceSync() ? <PaidGate /> : <SiteGate />;
}

function SiteGate() {
  const gateActive =
    show && (Boolean(import.meta.env.VITE_FIREBASE_API_KEY) || requiresDesktopSignInSync());
  const [phase, setPhase] = useState<'app' | 'verifying-license' | 'completing-link' | 'signin'>(() => {
    if (!gateActive) return 'app';
    // An emailed sign-in link is finished before anything else: a browser that
    // holds a licence used to go straight to the app with the link's code left
    // unused, so signing in by email from the profile sheet, on a licensed
    // machine, came back still signed out (`npm run signin` 16).
    // Offline, a browser already let in goes to the show rather than wait on
    // Firebase's network timeout; the link is still in the address for later.
    if (hasEmailSignInLink() && getPendingEmail() && (navigator.onLine || orSignIn() === 'signin')) return 'completing-link';
    if (hasValidLicenseSync() || isSignedInCached()) return 'app';
    if (hasStoredLicenseCandidateSync()) return 'verifying-license';
    return 'signin';
  });

  // The landing page is up at `/`; for a visitor who must sign in, the
  // sign-in opens over it, and for one who need not, Play opens the show.
  const [landing, setLanding] = useState(() => landingFirst(phase !== 'app'));
  const [asking, setAsking] = useState(!landing);
  const play = () => {
    // The show is wanted now: its chunks if the webpage's load had not yet
    // asked for them, and the GPU, for a visitor who goes straight to it.
    preloadApp();
    if (phase === 'app') askGpuEarly();
    try {
      if (appPath() === '/') {
        window.history.pushState(window.history.state, '', `${at(SHOW_PATH)}${window.location.search}${window.location.hash}`);
      }
    } catch { /* a sandboxed frame: the address stays, the show still opens */ }
    if (phase === 'app') setLanding(false); else setAsking(true);
  };
  const signedIn = () => { setLanding(false); setPhase('app'); };
  const dismissSignIn = () => {
    setAsking(false);
    setLanding(true);
    try {
      if (appPath().replace(/\/$/, '') === SHOW_PATH) {
        window.history.pushState(window.history.state, '', `${BASE}${window.location.search}${window.location.hash}`);
      }
    } catch { /* a sandboxed frame: the address stays, landing still shows */ }
  };

  // Back from the sign-in to the webpage uncovers it. Once the plate is up,
  // back changes the address and nothing else: no auth or address change
  // takes a running show down (the never-lock-out rule, PLAN.md 23.10).
  useEffect(() => {
    if (!landing) return;
    const onPop = () => {
      if (appPath() === '/') setAsking(false);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [landing]);

  useEffect(() => {
    if (!gateActive) return;
    if (phase === 'app') {
      if (import.meta.env.VITE_FIREBASE_API_KEY) {
        void import('./lib/firebaseAuth').then((m) => m.verifyReturningUserInBackground());
      }
      return;
    }
    if (phase === 'verifying-license') {
      let cancelled = false;
      void verifyStoredLicenseOnLoad()
        .then((valid) => {
          if (!cancelled) setPhase(valid ? 'app' : 'signin');
        })
        .catch(() => {
          if (!cancelled) setPhase('signin');
        });
      return () => {
        cancelled = true;
      };
    }
    if (phase === 'completing-link') {
      if (import.meta.env.VITE_FIREBASE_API_KEY) {
        let cancelled = false;
        void import('./lib/firebaseAuth')
          .then((m) => m.completeEmailLinkSignIn())
          .then((res) => {
            if (cancelled) return;
            setPhase(res.needsEmail ? orSignIn() : 'app');
          })
          .catch(() => {
            // A spent or broken link never locks out a browser that was let in
            // before it (a licence, or a session): it goes on to the show. And it
            // is dropped, address and pending email both: left there, every load
            // tried it again, and the sheet's sign-in offered only "Complete
            // sign-in" on a dead link (the review of #460).
            if (cancelled) return;
            if (navigator.onLine) {
              stripEmailSignInParams();
              clearPendingEmail();
            }
            setPhase(orSignIn());
          });
        return () => {
          cancelled = true;
        };
      }
    }
  }, [gateActive, phase]);

  if (phase === 'completing-link' || phase === 'verifying-license') {
    return <Loading />;
  }
  if (phase === 'signin') {
    if (LazySignIn) {
      return (
        <>
          {landing && <LazyLanding onPlay={play} covered={asking} />}
          {asking && <LazySignIn onSignedIn={signedIn} onClose={dismissSignIn} />}
        </>
      );
    }
    return <LazyLicenseGate onUnlocked={() => setPhase('app')} />;
  }
  if (landing && !asking) return <LazyLanding onPlay={play} covered={false} />;
  return <Root />;
}

const render = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Boot>
      <Suspense fallback={<Loading />}>
        <Gate />
      </Suspense>
    </Boot>
  </StrictMode>,
);

/*
  The hand-over from the Electron app to the native one (PLAN.md 54n-2c,
  lib/handoverKit.ts). In the native app's first start after it, the page's
  storage arrives as the show kit the Electron app left: it goes in before
  anything is drawn, so no store is read from the empty storage first and
  written back over it, and the page starts again on it. Everywhere else
  (the site, the Electron app, every later start) the question is answered
  with nothing and the page draws at once; three seconds at most, so an app
  that never answers cannot keep the show from starting. Then, in the
  Electron app, the kit is kept written while a hand-over release waits.
*/
const macBridge = show ? (window as Window & { __CHROMAGLASS_NATIVE__?: HandoverBridge }).__CHROMAGLASS_NATIVE__ : undefined;
if (macBridge && typeof macBridge.handoverKit === 'function') {
  const taken = takeHandoverKit(macBridge, (text) => import('./lib/showKit').then((m) => m.importShowKit(text)), (words) => window.alert(words));
  let drawn = false;
  const draw = () => { if (!drawn) { drawn = true; render(); } };
  setTimeout(draw, 3000);
  // A kit that goes in after the page was drawn anyway still starts the page again on it.
  void taken.then((summary) => {
    if (summary) { console.info(`[handover] the Electron app's show came across: ${summary}`); window.location.reload(); } else draw();
  });
} else {
  render();
}
if (macBridge) startHandoverWriter(macBridge, { exportKit: () => import('./lib/showKit').then((m) => m.exportShowKit(APP_VERSION)).then((k) => k.text) });
