/**
 * The Film panel's Window on the Mac app (PLAN 13-native-3e): the window the
 * app captures itself, as a stream the page's `<video>` can play.
 *
 * What it was. The Window button calls the browser's `getDisplayMedia`, and
 * WKWebView, the Mac app's page, has none: the button failed with "This
 * browser cannot capture a window", the one Film source the web had and the
 * Mac app lacked. The app now shows the system's own picker
 * (SCContentSharingPicker, `mac/Sources/ChromaGlassNative/FilmCapture.swift`)
 * and captures the pick, so the person picks as on the web and needs no
 * Screen Recording permission: the pick is the permission.
 *
 * Two roads out of the app, for two readers. The plate's frames go to the
 * helper as surfaces, the same kind a decoded file's go (`filmPlay`'s
 * `{kind:'window'}`, `macFilm.ts`), so the Metal plate shows the window at
 * the capture's own rate and the page never touches a pixel of it. The page
 * still wants the film in its `<video>`: the desk's look at it, useFilmSense's
 * reading of its colour and motion, and the web-view plate (the app's other
 * plate) drawing it. For those the page reads the newest frame as a JPEG from
 * the app's door (`cgframe://frame/film-window`, FrameDoor's `serve`) and
 * draws it into a canvas whose `captureStream` the `<video>` plays. Ten
 * frames a second while Metal draws the plate (the readers want colour and
 * motion, not smoothness), thirty while the page does.
 *
 * Why poll and not push. A push would be a JavaScript call per frame carrying
 * a picture as text; a GET brings bytes, one request in flight at a time, so
 * a page that falls behind skips frames instead of queueing them.
 */
import { macDrawsPlate } from './macApp';

/** What the Mac app's bridge offers (`Resources/bridge.js`, `filmWindow`). */
export interface AppFilmWindow {
  /** True in the native app only; Electron's member says false (its browser picks). */
  available: boolean;
  pick(): Promise<{ ok: boolean; width?: number; height?: number; why?: string }>;
  stop(): Promise<unknown>;
  state(): Promise<unknown>;
  onEnded(fn: (p: unknown) => void): () => void;
}

/** The app's door the window's newest frame is read from. */
export const FILM_WINDOW_ROUTE = 'cgframe://frame/film-window';

/** The Mac app's window capture, where the page runs in the Mac app; null anywhere else. */
export function appFilmWindow(): AppFilmWindow | null {
  // Electron's bridge has the member too, to keep the two bridges one contract, and says
  // `available: false`: its Chromium's getDisplayMedia is the picker there.
  const native = (window as unknown as { __CHROMAGLASS_NATIVE__?: { filmWindow?: AppFilmWindow } }).__CHROMAGLASS_NATIVE__;
  return native?.filmWindow?.available === true ? native.filmWindow : null;
}

/**
 * Show the app's picker and, once a window is picked, a stream of it. A
 * cancelled picker throws `NotAllowedError`, as the browser's does, so the
 * desk says "no window was shared" in either app. `onEnded` hears the window
 * close (or its sharing stopped from the menu bar). Stopping the stream's
 * track stops the capture.
 */
/**
 * Which pick is the app's capture now. The app holds one window capture, and a second pick
 * replaces it there before the page lets the first stream go; that first stream's loop then
 * sees its track ended and would stop the app's capture, which is by then the new window's.
 * So only the newest stream may tell the app to stop.
 */
let newestPick = 0;

export async function openAppFilmWindow(app: AppFilmWindow, onEnded: () => void): Promise<MediaStream> {
  const mine = ++newestPick;
  const picked = await app.pick();
  if (!picked?.ok) {
    if (picked?.why === 'cancelled') throw new DOMException('The picker was closed.', 'NotAllowedError');
    throw new Error(picked?.why || 'The app could not capture that window.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, picked.width ?? 1280);
  canvas.height = Math.max(2, picked.height ?? 720);
  const ctx = canvas.getContext('2d');
  const fps = macDrawsPlate() ? 10 : 30;
  const stream = canvas.captureStream(fps);
  const track = stream.getVideoTracks()[0];
  let done = false;
  const finish = (ended: boolean) => {
    if (done) return;
    done = true;
    unhear();
    if (mine === newestPick) void app.stop().catch(() => { /* the app's to log */ });
    for (const t of stream.getTracks()) t.stop();
    if (ended) onEnded();
  };
  const unhear = app.onEnded(() => finish(true));
  const step = async () => {
    // The page let the film go (stopFilm stops the tracks): the capture goes with it.
    if (done || !track || track.readyState === 'ended') { finish(false); return; }
    const began = performance.now();
    try {
      const res = await fetch(FILM_WINDOW_ROUTE, { mode: 'cors', cache: 'no-store' });
      if (res.status === 200 && ctx && !done) {
        const bitmap = await createImageBitmap(await res.blob());
        if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) { canvas.width = bitmap.width; canvas.height = bitmap.height; }
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
      }
    } catch { /* a frame missed; the next one comes */ }
    setTimeout(() => { void step(); }, Math.max(0, 1000 / fps - (performance.now() - began)));
  };
  void step();
  return stream;
}
