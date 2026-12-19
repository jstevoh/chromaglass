/**
 * Whether a window fills its screen with nothing over it: the one rule the
 * show's laptop (`readWindowFullscreen` in useCastSession, which decides the
 * "Make it full screen" chip) and the wall itself (CastDisplay's hint asking
 * for a click) both read, so the two can never disagree about one window.
 *
 * It has no imports on purpose: `npm run macshell`'s core part builds this
 * file alone and judges it on made-up windows, the notched laptop among them
 * (13-native-2f), with no app around it.
 */

/** What the rule reads of a window: its sizes, its screen's, and whether the page is in its own full screen. */
export interface WindowMeasure {
  /** `document.fullscreenElement` is set: the page's own full screen. */
  fullscreen: boolean;
  /** The page runs in one of the Mac apps (`isDesktopApp()`), where a window can fill its screen without the page's full screen. */
  app: boolean;
  innerWidth: number;
  innerHeight: number;
  outerWidth: number;
  outerHeight: number;
  screenWidth: number;
  screenHeight: number;
}

/*
  Whether the window shows no frame. The page's own full screen is the one way
  in a browser: the OS's (the green button) keeps Chrome's title bar over the
  wall (CastHint says so on the wall itself), and a window dragged to the
  screen's size there still has its bar.

  The Mac apps are different, and that difference left the chip stuck there
  (the owner, 2026-10-29: "I can't get rid of this popup"). Their projector is
  a plain window, and the OS's full screen on a plain window hides the title
  bar entirely; the native app fills a projector's screen with a borderless
  window above the menu bar instead (mac/Sources/ChromaGlassNative/Projectors.swift
  says why). A window put there by the green button, by the app, or by
  desktop/main.js when the page's own full screen was refused, filled its
  screen with nothing over it, and the chip went on asking, because only
  `fullscreenElement` was read. So in the app a window whose page covers its
  whole screen counts as filling it, whatever put it there. A window merely
  zoomed to the screen still has its title bar and the menu bar above it, so
  its page is shorter than the screen and still counts as framed.

  A screen with a camera notch (every MacBook Air and Pro since 2021) is the
  exception the height test missed, and the Air's run of `npm run desktop`
  (2026-12-05) found it: the chip stayed up 2 s after the window's own full
  screen. macOS keeps a full-screen window below the notch and paints the
  strip beside it black (a 1470×923 window on a 1470×956 panel), so the page
  there is short of the screen by the menu bar's height, with no title bar
  over it at all. The title bar is the thing being asked about, so the app
  asks for it directly: a window whose outer size is its page's has no frame,
  and one with no frame that spans its screen's width fills it. A framed
  window (zoomed, or dragged to the screen's size) has its title bar between
  the two, so it still reads as framed; under Xvfb, where no window manager
  draws a frame, a window short of its screen's width still does too.

  The height is not held to the menu bar's (`availHeight`): with the menu bar
  set to hide, that is the whole screen, and the notch's strip is not.

  Until 13-native-2f the wall's own copy of this rule (CastDisplay) had kept
  only the height test, under a comment saying it was the same rule as the
  laptop's: so on a notched laptop the laptop's chip went away and the wall
  still asked for a click over a window already filled. One function for both
  is the fix; macshell's windows part reads the wall's answer on the Mac.
*/
export function fillsScreen(m: WindowMeasure): boolean {
  if (m.fullscreen) return true;
  if (!m.app || m.innerWidth < m.screenWidth - 1) return false;
  if (m.innerHeight >= m.screenHeight - 1) return true;
  return m.outerWidth - m.innerWidth <= 1 && m.outerHeight - m.innerHeight <= 1;
}

/** Read a live window (this one, or a popup of the same origin) into `fillsScreen`. Throws when the window is not ours to read. */
export function measureWindow(w: Window, app: boolean): WindowMeasure {
  return {
    fullscreen: !!w.document.fullscreenElement,
    app,
    innerWidth: w.innerWidth, innerHeight: w.innerHeight,
    outerWidth: w.outerWidth, outerHeight: w.outerHeight,
    screenWidth: w.screen.width, screenHeight: w.screen.height,
  };
}

/** `fillsScreen` of a live window. `app` is `isDesktopApp()`, passed in so this file stays free of imports. */
export function windowFills(w: Window, app: boolean): boolean {
  return fillsScreen(measureWindow(w, app));
}
