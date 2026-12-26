/**
 * Who needs every refresh drawn whatever the step rate (`holdEveryRefresh`):
 * read by the show's gate (lib/drawGate.ts), and by the page to tell an engine
 * in a worker, whose gate is that thread's own (./frameCopies.ts, PLAN 50d-5e-8).
 *
 * The Record button's take where its track cannot be asked for frames (WebKit:
 * lib/takeFrame.ts `canAskFrames`; in Chromium a take asks for one frame per
 * image instead, PLAN 47p-7c-2w-e-5, and the gate draws once an image through
 * it). Chromium's `captureStream(60)` keeps a
 * paint only once a sixtieth of a second has passed since the last it kept
 * (PLAN 47p-7c-2v), and two 120.5 Hz refreshes are 16.6 ms, a hair under:
 * painted every refresh the take keeps every second paint or every third,
 * painted every second refresh it would keep every other paint, thirty
 * frames a second. So while a take runs the canvas is painted every refresh
 * as it was, and the governor prices the plate as it did; drawing once an
 * image in a take waits on 2v (the take asks for each frame it keeps).
 */
const everyRefresh = new Set<string>();

/** Hold the show's gate to every refresh while `on` (`who` names the holder: `'recording'`). */
export function holdEveryRefresh(who: string, on: boolean): void {
  if (on) everyRefresh.add(who); else everyRefresh.delete(who);
}

/** Whether anyone holds it. */
export function everyRefreshHeld(): boolean { return everyRefresh.size > 0; }
