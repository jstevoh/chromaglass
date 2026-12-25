import { useState, useRef, useCallback, useEffect } from 'react';
import { CAST_CHANNEL, type CastMessage } from '../lib/castProtocol';
import { castBuildNote, castBuildTag } from '../lib/castBuild';
import { isDesktopApp } from '../lib/platform';
import { windowFills } from '../lib/windowFill';
import { publishWallFill } from '../lib/show/wallFill';
import { holdSdr } from '../lib/screenRange';
import { isMetalWall, metalProjectorChosen, openMetalProjector, subscribeMetalProjector, wallKindOf } from '../lib/metalProjector';
import { stageMoved, wallWanted } from '../lib/wallKind';
import { showWarningElapsed } from '../lib/showWarning';
import { standbyOn } from '../lib/liveStandby';
import { pickProjector, type ProjectorScreen } from './useProjector';

/**
 * The sender side of casting.
 *
 * Presentation API first: Chrome shows its device picker and presents the
 * receiver page on a Chromecast or a second display. That page runs in its
 * own context, so it is driven over the PresentationConnection. If there is
 * no Presentation API, or the user cancels the picker, a popup window is
 * opened instead and driven over a BroadcastChannel. Either way `send`
 * reaches whatever receiver is live, and `onReceiverReady` fires when one
 * connects so the app can push a full snapshot.
 */
export function useCastSender(
  onReceiverReady: () => void,
  onStage?: (size: { width: number; height: number } | null) => void,
  /** Something went wrong the operator needs to know about, in words. */
  onTrouble?: (message: string) => void,
) {
  const [isCasting, setIsCasting] = useState(false);
  // A projector's window shows a copy of this canvas, on another screen and in standard range (52-3): this one is finished SDR while it is open.
  useEffect(() => { holdSdr('cast', isCasting); return () => holdSdr('cast', false); }, [isCasting]);
  /** For a window we opened: whether it fills its screen (the browser's own fullscreen, no title bar); null when unknown or not a window. */
  const [windowFullscreen, setWindowFullscreen] = useState<boolean | null>(null);
  // The Ready list (54r-6) is drawn with no props, far from App(): it reads this from lib/show/wallFill.ts.
  useEffect(() => { publishWallFill(windowFullscreen); return () => publishWallFill(null); }, [windowFullscreen]);
  /**
   * The operator said "leave it" to the chip that asks for the projector
   * window's full screen. Held for that window only: a new one (a fresh Send
   * to wall, or the wall taken back after a reload) asks again.
   */
  const [fillDismissed, setFillDismissed] = useState(false);
  /**
   * What the projector window says it is, when that is not this page's build
   * (`castBuildNote`), else null. Set by the receiver's hello, so it is there
   * as soon as the window is, and gone with the window.
   */
  const [receiverBuild, setReceiverBuild] = useState<string | null>(null);
  const [buildDismissed, setBuildDismissed] = useState(false);
  const receiverBuildRef = useRef<string | null>(null);
  const windowRef = useRef<Window | null>(null);
  const connectionRef = useRef<PresentationConnectionLike | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const checkIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const screenDetailsRef = useRef<ScreenDetailsLike | null>(null);
  const screenDetachRef = useRef<(() => void) | null>(null);
  const readyRef = useRef(onReceiverReady);
  readyRef.current = onReceiverReady;
  const stageRef = useRef(onStage);
  stageRef.current = onStage;
  /** The size the app last named for a Metal wall, fed by the page or by the Metal plate (lib/wallKind.ts `stageMoved`). */
  const toldStage = useRef<{ width: number; height: number } | null>(null);
  const troubleRef = useRef(onTrouble);
  troubleRef.current = onTrouble;
  /** Bumped per open, so a fresh window never reuses a stale window's name. */
  const openSeq = useRef(0);

  const detachScreenWatch = useCallback(() => {
    screenDetachRef.current?.();
    screenDetachRef.current = null;
    screenDetailsRef.current = null;
  }, []);

  /**
   * Move a live popup projector window back onto the external screen after a
   * knocked HDMI cable comes back (PLAN.md 14g, 24.2). Skips the Metal wall
   * (not a browser Window) and Presentation connections (driven by the OS).
   */
  const moveWindowToProjector = useCallback((details: ScreenDetailsLike) => {
    const live = windowRef.current;
    if (!live || live.closed || isMetalWall(live) || connectionRef.current) return;
    const asScreen = (sc: ScreenLike): ProjectorScreen => ({ ...sc, label: sc.label ?? '' });
    const target = pickProjector({
      screens: details.screens.map(asScreen),
      currentScreen: asScreen(details.currentScreen),
    });
    if (!target) return;
    try {
      live.moveTo(target.availLeft, target.availTop);
      live.resizeTo(target.availWidth, target.availHeight);
    } catch { /* window closed or cross-origin */ }
  }, []);

  const attachScreenWatch = useCallback((details: ScreenDetailsLike) => {
    detachScreenWatch();
    screenDetailsRef.current = details;
    const onChange = () => moveWindowToProjector(details);
    if (details.addEventListener) {
      details.addEventListener('screenschange', onChange);
      screenDetachRef.current = () => details.removeEventListener?.('screenschange', onChange);
    } else {
      const prev = details.onscreenschange ?? null;
      details.onscreenschange = () => { prev?.(); onChange(); };
      screenDetachRef.current = () => { details.onscreenschange = prev; };
    }
  }, [detachScreenWatch, moveWindowToProjector]);

  const cleanup = useCallback(() => {
    if (checkIntervalRef.current) {
      clearInterval(checkIntervalRef.current);
      checkIntervalRef.current = null;
    }
    detachScreenWatch();
    windowRef.current = null;
    connectionRef.current = null;
    channelRef.current?.close();
    channelRef.current = null;
    stageRef.current?.(null);
    toldStage.current = null;
    setIsCasting(false);
    setWindowFullscreen(null);
    setFillDismissed(false);
    receiverBuildRef.current = null;
    setReceiverBuild(null);
    setBuildDismissed(false);
  }, [detachScreenWatch]);

  /** A receiver's hello: compare its build with ours, then send it everything. */
  const onHello = useCallback((build: string | undefined) => {
    const note = castBuildNote(castBuildTag(), build);
    // A new note asks again even if the last one was dismissed: a window
    // reloaded onto yet another build is news.
    if (receiverBuildRef.current !== note) setBuildDismissed(false);
    receiverBuildRef.current = note;
    setReceiverBuild(note);
    readyRef.current();
  }, []);

  /*
    Whether the projector window shows no frame: `windowFills` (src/lib/windowFill.ts),
    the one rule the wall's own hint reads too. Its comment says why the Mac apps
    count a window that covers its screen, and why a notched laptop's full screen,
    short of the panel by the strip beside the camera, still counts as filled.
  */
  const readWindowFullscreen = useCallback((w: Window): boolean | null => {
    try { return windowFills(w, isDesktopApp()); } catch { return null; }   // not ours to read
  }, []);

  /**
   * Make the projector window fill its screen from a gesture in this window.
   * A title bar on it (the app's name, or the address) is the browser's
   * window frame: the OS's full screen keeps it, the browser's own removes
   * it, and that needs a gesture — normally one on that window. Capability
   * delegation hands this window's gesture to it, so a click here does it
   * (measured in Chromium 153: the projector's requestFullscreen resolves
   * from a delegated message, with no activation of its own). Must be
   * called from a click or key press.
   *
   * In the Mac app the app's side does it as well (desktop/main.js
   * `fillProjector`): it needs no gesture, and when the page's full screen is
   * refused it falls back to the window's own, which the read above counts.
   */
  const fillWindow = useCallback(() => {
    const w = windowRef.current;
    if (!w || w.closed || readWindowFullscreen(w) !== false) return;
    const native = (window as unknown as { __CHROMAGLASS_NATIVE__?: { fillProjector?: () => Promise<unknown> } }).__CHROMAGLASS_NATIVE__;
    if (isDesktopApp()) void native?.fillProjector?.().catch(() => { /* an older app, or the window went */ });
    const msg = { chromaglass: 'fullscreen' };
    try {
      (w.postMessage as unknown as (m: unknown, o: { targetOrigin: string; delegate?: string }) => void)(msg, { targetOrigin: window.location.origin, delegate: 'fullscreen' });
    } catch {
      try { w.postMessage(msg, window.location.origin); } catch { /* gone */ }
    }
  }, [readWindowFullscreen]);

  const openChannel = useCallback(() => {
    if (channelRef.current || typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(CAST_CHANNEL);
    bc.onmessage = (e: MessageEvent<CastMessage>) => {
      if (e.data?.type === 'hello') onHello(e.data.build);
      if (e.data?.type === 'stage') {
        stageRef.current?.({ width: e.data.width, height: e.data.height });
        const elapsedMs = showWarningElapsed();
        if (elapsedMs !== null) bc.postMessage({ type: 'show-warning', elapsedMs } satisfies CastMessage);
        // On or off: a wall that outlived a reload of the show may still have the card up.
        bc.postMessage({ type: 'standby', on: standbyOn() } satisfies CastMessage);
      }
      // The receiver closing, at the moment it happens rather than whenever
      // the poll next comes round.
      if (e.data?.type === 'goodbye') cleanup();
    };
    channelRef.current = bc;
  }, [cleanup, onHello]);

  /**
   * Take a projector window as this show's: the one just opened, or one a
   * reload of this page left open (`adopt`, below).
   */
  const hold = useCallback((castWindow: Window) => {
    if (windowRef.current !== castWindow) setFillDismissed(false);
    windowRef.current = castWindow;
    openChannel();
    setIsCasting(true);
    // Cleared first: opening twice used to leave the previous poll running for
    // a window nobody holds a reference to any more.
    if (checkIntervalRef.current) clearInterval(checkIntervalRef.current);
    checkIntervalRef.current = setInterval(() => {
      if (castWindow.closed) { cleanup(); return; }
      setWindowFullscreen(readWindowFullscreen(castWindow));
    }, 400);
  }, [cleanup, openChannel, readWindowFullscreen]);

  /*
    A reload of the show leaves the wall open (S15, docs/stability-plan.md).

    The projector window belongs to the browser, not to this document: F5,
    Boot's "clear the cache and reload", `startOver()` after a stale chunk or
    a crash all replace the show's page and leave the popup standing, with
    the same `window.opener`, which a reload does not close. What went with
    the old page was everything that tied the two together: the mirror's
    `paint` hook on this window, this hook's reference to the popup, its
    BroadcastChannel and its poll. Measured on main: after `page.reload()` the
    wall held its last frame forever, said nothing, and the new show's
    `isCasting` was false, so Send to wall opened a second projector beside
    the stranded one.

    The popup can find this page (it has `opener`); this page cannot find the
    popup (a window has no list of the windows it opened, and the old page's
    reference died with it). So the wall asks: its watch sees its `paint`
    gone from the opener, puts it back, and calls this to be taken as the
    show's projector again. Once it has had to, it goes on asking four times
    a second, so a hold this page dropped while the window stayed up (a
    receiver's goodbye on the channel clears it too) is taken back at once
    rather than leaving a lit wall the show thinks is gone. 'taken' is a new
    hold, which the wall answers with its size; 'held' is this window already;
    a different one, while the held one is still open, or any window while
    Chrome is presenting, is refused, and that wall stays dark rather than two
    projectors taking turns on one hook.
  */
  const adopt = useCallback((wall: Window): 'taken' | 'held' | false => {
    try { if (!wall || wall.closed) return false; } catch { return false; }
    // Presenting to a Chromecast or a display through Chrome: that is this
    // show's projector, and a stranded window taken as well would end the
    // presentation's state when it closed (cleanup clears both).
    if (connectionRef.current) return false;
    const live = windowRef.current;
    if (live && !live.closed) return live === wall ? 'held' : false;
    hold(wall);
    // The new page's state, to a mirror that has none of it to need: the same
    // call a fresh window gets on its hello, so a receiver-shaped wall is
    // never left on the opening snapshot either.
    readyRef.current();
    return 'taken';
  }, [hold]);

  useEffect(() => {
    const w = window as unknown as { __chromaglassWallBack?: (wall: Window) => 'taken' | 'held' | false; __chromaglassMirror?: unknown };
    w.__chromaglassWallBack = adopt;
    /*
      And the wall told at once that this page is going, so it goes dark
      while the next page loads instead of holding the last frame for however
      long the reload takes. The hook is the wall's to put back (it does,
      when it finds the new page), so taking it away is the whole message.
      `pagehide` for the reason the receiver uses it: it fires on a reload
      and on a closed tab alike.
    */
    const going = () => { try { delete w.__chromaglassMirror; } catch { /* nothing to take */ } };
    window.addEventListener('pagehide', going);
    return () => {
      if (w.__chromaglassWallBack === adopt) delete w.__chromaglassWallBack;
      window.removeEventListener('pagehide', going);
    };
  }, [adopt]);

  /**
   * Open the receiver in a window. With the Window Management API and a
   * second screen present, the window is placed on the other screen at its
   * full size — the projector plugged into the laptop, which is what most
   * shows are. Otherwise a large popup on this screen.
   */
  const openWindow = useCallback(async (castUrl: string, screen?: ScreenLike | null) => {
    // The window must open in the click itself: anything after an await has
    // lost the user gesture and is blocked as a popup. So open first, then
    // find the other screen and move the window there. When the projector
    // is already known, the window opens straight on it, and fullscreen
    // where the browser allows a popup to (Chrome, with the permission).
    const features = screen
      ? `popup,fullscreen,left=${Math.round(screen.availLeft)},top=${Math.round(screen.availTop)},width=${Math.round(screen.availWidth)},height=${Math.round(screen.availHeight)}`
      : 'popup,width=1920,height=1080';
    /*
      Reopening after the window was closed by hand.

      Three things made that unreliable, and the first one made it silent.

      A blocked popup returned false and said nothing at all, so "Send to
      wall" did visibly nothing and there was no way to tell a blocked popup
      from a broken feature. Chrome is readier to block the second open than
      the first, which is exactly the case being reported.

      The window was opened under a fixed name, and a named target that the
      browser still half-remembers can hand back a window that never
      navigates — so the name now carries a counter and every open is its own
      window.

      And an open window should be brought forward rather than duplicated:
      pressing the button twice meant a second projector nobody asked for.
    */
    const live = windowRef.current;
    if (live && !live.closed) {
      try { live.focus(); } catch { /* another screen, another space */ }
      return true;
    }
    /*
      The native Mac app's projector drawn by Metal, when its View menu says so
      (lib/metalProjector.ts, PLAN 13-native-1b). It is held as a window is: its
      `closed` is the app's word, `close` asks the app. No receiver page says
      its size, so the app's answer is the stage, and the show draws at that
      size as it does for a window's `stage` message. An app that cannot (no
      Metal, no screen) answers null and the web-view projector opens instead.
      No gesture is lost to the wait: this app opens windows without one.
    */
    if (metalProjectorChosen()) {
      const metal = await openMetalProjector((message) => troubleRef.current?.(message));
      if (metal) {
        hold(metal.wall);
        // A wall fed by the Metal plate has a stage too (PLAN 13-native-1h-2): the wall's
        // every pixel, which the plate's engine in the app is told as any stage is.
        toldStage.current = metal.stage;
        stageRef.current?.(metal.stage);
        readyRef.current();
        return true;
      }
    }
    const castWindow = window.open(castUrl, `chromaglass-cast-${++openSeq.current}`, features);
    if (!castWindow) {
      troubleRef.current?.('Chrome blocked the projector window — allow pop-ups for this site');
      return false;
    }
    hold(castWindow);
    try {
      const w = window as unknown as { getScreenDetails?: () => Promise<ScreenDetailsLike> };
      if (w.getScreenDetails) {
        const details = await w.getScreenDetails();
        if (!castWindow.closed) attachScreenWatch(details);
        const asScreen = (sc: ScreenLike): ProjectorScreen => ({ ...sc, label: sc.label ?? '' });
        const other = pickProjector({
          screens: details.screens.map(asScreen),
          currentScreen: asScreen(details.currentScreen),
        });
        const target = screen ?? other;
        if (target && !castWindow.closed) {
          castWindow.moveTo(target.availLeft, target.availTop);
          castWindow.resizeTo(target.availWidth, target.availHeight);
        }
      }
    } catch {
      // Permission refused or no such API: the window stays where it opened.
    }
    return true;
  }, [hold, attachScreenWatch]);

  // (Auto-fill on next click was removed to let users interact with settings while windowed)

  const startCast = useCallback(async (mode: 'window' | 'device' = 'device', screen?: ScreenLike | null) => {
    const castUrl = castAddress();

    if (mode === 'window') { await openWindow(castUrl, screen); return; }

    // Presentation API: Chrome's device picker, with Chromecasts in it. The
    // receiver page is presented there and driven over the connection.
    const PR = (window as unknown as { PresentationRequest?: new (urls: string[]) => PresentationRequestLike }).PresentationRequest;
    if (PR) {
      try {
        const request = new PR([castUrl]);
        const connection = await request.start();
        connectionRef.current = connection;
        connection.onmessage = (e: MessageEvent<string>) => {
          try {
            const msg = JSON.parse(e.data) as CastMessage;
            if (msg.type === 'hello') onHello(msg.build);
          } catch { /* not ours */ }
        };
        connection.onconnect = () => readyRef.current();
        connection.onclose = cleanup;
        connection.onterminate = cleanup;
        setIsCasting(true);
        if (connection.state === 'connected') readyRef.current();
        return;
      } catch {
        // The user closed the picker, or there was nothing to present to.
      }
    }

    // No device chosen: a window on this machine, driven over a BroadcastChannel.
    await openWindow(castUrl);
  }, [cleanup, openWindow, onHello]);

  const stopCast = useCallback(() => {
    try { connectionRef.current?.terminate(); } catch { /* already gone */ }
    try { windowRef.current?.close(); } catch { /* already gone */ }
    cleanup();
  }, [cleanup]);

  /** Deliver a message to the live receiver, whichever kind it is. */
  const send = useCallback((msg: CastMessage) => {
    const conn = connectionRef.current;
    if (conn && conn.state === 'connected') {
      try { conn.send(JSON.stringify(msg)); } catch { /* connection dropped mid-send */ }
    }
    channelRef.current?.postMessage(msg);
  }, []);

  // If the cast window was adopted after a reload or opened before screenschange
  // was watched, subscribe without prompting when permission is already granted.
  useEffect(() => {
    if (!isCasting || screenDetailsRef.current) return;
    const live = windowRef.current;
    if (!live || live.closed || isMetalWall(live) || connectionRef.current) return;
    let alive = true;
    (async () => {
      const w = window as unknown as { getScreenDetails?: () => Promise<ScreenDetailsLike> };
      const perms = (navigator as unknown as { permissions?: { query: (d: { name: string }) => Promise<{ state: string }> } }).permissions;
      if (!w.getScreenDetails || !perms) return;
      let state = 'prompt';
      try { state = (await perms.query({ name: 'window-management' })).state; } catch { try { state = (await perms.query({ name: 'window-placement' })).state; } catch { return; } }
      if (!alive || state !== 'granted' || screenDetailsRef.current) return;
      try {
        const details = await w.getScreenDetails();
        if (alive && windowRef.current && !windowRef.current.closed) attachScreenWatch(details);
      } catch { /* permission revoked or unavailable */ }
    })();
    return () => { alive = false; };
  }, [isCasting, attachScreenWatch]);

  useEffect(() => () => { cleanup(); }, [cleanup]);

  /*
    The View menu's "Projector Drawn by Metal" turned over while a projector is
    up: the wall changes kind there and then, rather than at the next Send to
    wall, so the menu's tick is always what is on the wall. Off a projector
    that cannot keep up is the way back the Metal one's warning names.

    Two more things the app's word can change with a wall up (PLAN 13-native-1h,
    lib/wallKind.ts). The Metal plate's helper ended and the page has the plate
    again: the wall its frames fed is closed and opened as the kind the menu
    chose, since a wall is given its feed and its pixel format when it opens.
    And the projector changed size under a wall drawn by Metal, fed by the
    page or by the plate (another resolution picked on it, or the cable moved
    to another one): the app names the new size and the show is told to draw
    at it.
  */
  useEffect(() => subscribeMetalProjector((s) => {
    const live = windowRef.current;
    if (!live || live.closed || connectionRef.current) return;
    const kind = wallKindOf(live);
    if (kind === wallWanted(s)) {
      const moved = stageMoved(kind, s, toldStage.current);
      if (moved) { toldStage.current = moved; stageRef.current?.(moved); }
      return;
    }
    try { live.close(); } catch { /* already gone */ }
    cleanup();
    void openWindow(castAddress());
  }), [cleanup, openWindow]);

  const dismissFill = useCallback(() => setFillDismissed(true), []);
  const dismissBuild = useCallback(() => setBuildDismissed(true), []);

  return {
    isCasting, startCast, stopCast, send, windowFullscreen, fillWindow, fillDismissed, dismissFill,
    /** The projector window's build when it is not this page's, null when it is (or when it is dismissed). */
    receiverBuild: buildDismissed ? null : receiverBuild,
    dismissBuild,
  };
}

/** The receiver page's address, beside this show's. */
function castAddress(): string {
  const debug = new URLSearchParams(window.location.search).has('debug') ? '&debug' : '';
  return `${window.location.origin}${window.location.pathname}?cast=true${debug}`;
}

// The Presentation API is not in every TypeScript lib; the shape used here.
interface PresentationRequestLike {
  start(): Promise<PresentationConnectionLike>;
}
export interface ScreenLike {
  left: number; top: number;
  availLeft: number; availTop: number; availWidth: number; availHeight: number;
  isPrimary?: boolean;
  isInternal?: boolean;
  label?: string;
}
interface ScreenDetailsLike {
  screens: ScreenLike[];
  currentScreen: ScreenLike;
  onscreenschange?: (() => void) | null;
  addEventListener?: (type: string, cb: () => void) => void;
  removeEventListener?: (type: string, cb: () => void) => void;
}
interface PresentationConnectionLike {
  state: 'connecting' | 'connected' | 'closed' | 'terminated';
  send(data: string): void;
  terminate(): void;
  close(): void;
  onmessage: ((e: MessageEvent<string>) => void) | null;
  onconnect: (() => void) | null;
  onclose: (() => void) | null;
  onterminate: (() => void) | null;
}
