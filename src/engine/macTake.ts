/**
 * The page's Record and still under the Mac app's Metal plate (PLAN
 * 13-native-9b): the lines the page says and the answers it hears.
 *
 * Under View → Plate Drawn by Metal the wall is the app's: the helper draws
 * the engine into IOSurfaces the app made and shows them in a Metal layer
 * under the page, and the page's own canvas is clear so that layer shows
 * through (13-native-6c). The page's recorder (hooks/useRecorder.ts) films a
 * canvas with `captureStream`, so on that wall it filmed a clear canvas: the
 * Record button ran its clock and saved a file of nothing. The app already
 * made takes from the surfaces themselves (13-native-9, SurfaceRecorder.swift:
 * each frame the wall is handed, copied on the GPU into HEVC Main10 HLG for a
 * half-float wall or H.264 for an 8-bit one, with the sound the Mac plays) and
 * stills from the helper's own grab, and it already read
 * `{"type":"record","on":…}` and `{"type":"still"}` on the engine's door
 * (DawnPlate.swift `fromPage`). Nothing on the page said them. Now the one
 * Record button says them when the wall is on the door (app/useMacTake.ts),
 * and the take is the app's: a file where the show saves its own (Downloads
 * unless the owner picked a folder), never a blob in the page.
 *
 * Why lines on the engine's door and not a message handler of their own: the
 * door is already the one the wall's plate opened, it is there exactly when
 * the wall is the app's (`macEngineDoor`), and the app's answers come back on
 * it in order with the helper's. That door has one listener a channel
 * (engine.js), the wall's plate thread (`plateMac.ts` `macThread`), so the
 * answers are picked out there by type (`isTakeAnswer`) and handed to the
 * take's own listeners (`plateMac.ts` `hearMacTake`) instead of the engine's
 * `hear`, which drops a type it does not know and would have lost them.
 *
 * Pure (no DOM), so `npm run enginewire` reads the same answer the page does.
 */

/** What the app answers a take or a still with (DawnPlate.swift `fromPage`, `say`). */
export type MacTakeAnswer =
  /** A take began; `path` is the file it is being written to, `hdr` whether it is HLG. */
  | { type: 'recording'; path: string; hdr?: boolean }
  /** A take ended (its figures, SurfaceRecorder.swift `finish`), or one could not begin (`error` alone). */
  | { type: 'recorded'; path?: string; error?: string; takeSeconds?: number; bytes?: number; appended?: number; status?: string; hdr?: boolean; audio?: { track?: boolean } }
  /** A still was written to `path`, or why not. */
  | { type: 'still'; path?: string; width?: number; height?: number; error?: string };

/** The answers' types: the ones `macThread` takes out of the engine's stream. */
export const MAC_TAKE_ANSWERS = ['recording', 'recorded', 'still'] as const;

/** Whether one line the door brought is a take's answer rather than the engine's. */
export function isTakeAnswer(m: unknown): m is MacTakeAnswer {
  const t = m && typeof m === 'object' ? (m as { type?: unknown }).type : undefined;
  return typeof t === 'string' && (MAC_TAKE_ANSWERS as readonly string[]).includes(t);
}

/**
 * The line that starts or ends a take. `sound` is the Record panel's "Sound in
 * the video": the app's take carries what the Mac plays (its system tap) or,
 * when off, no sound track at all, as the page's own recorder does.
 */
export function recordLine(on: boolean, sound = true): string {
  return JSON.stringify(on ? { type: 'record', on: true, sound } : { type: 'record', on: false });
}

/** The line that asks the app for a still of the wall (the helper's grab, a PNG). */
export const STILL_LINE = JSON.stringify({ type: 'still' });

/** The file's name alone, for a line on the desk or the phone (the folder is the show's). */
export function fileName(path: string | undefined): string {
  if (!path) return '';
  const i = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  return i >= 0 ? path.slice(i + 1) : path;
}
