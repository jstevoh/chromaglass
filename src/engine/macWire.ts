/**
 * The page's engine messages as the Mac app carries them to its Dawn helper
 * (PLAN 13-native-6b-7).
 *
 * Until 6b-7 the helper's engine (the worker's own, run in Node on Dawn since
 * 6b-6, `scripts/dawnplate-app.ts`) heard only what `npm run enginehelper`
 * typed at it: the Mac app drove 6a's frame lane and nothing opened the
 * engine lane. Now the page plays its plate on the helper the way it plays
 * one in a web worker (`components/plateWorker.ts`): the same `send` and
 * `open`, the same pointer, the same lane, with the worker swapped for a
 * port that writes each message as one JSON line through the web view's
 * script message handler to the app, which passes it to the helper.
 *
 * The worker's lane carries things no JSON line can, and things that belong
 * to a canvas on the page; this says which go and why the rest stay home,
 * once, so the page and the check (`npm run enginewire`) read one answer:
 *
 * - `open` goes as the engine's plain `OpenMsg`, its target the app's
 *   surfaces (the app writes their IOSurface ids in, and sizes the plate to
 *   the surfaces: a square in a window of its own, the canvas's box in
 *   pixels under the page since 6b-14), and it carries the page's
 *   press counts (50d-5b-5): a helper opened mid-show starts from them and
 *   replays no press. The worker's other extras stay: the page's globals, the
 *   canvas's box, the preview's hole and the callbacks are a page canvas's,
 *   and the helper builds its own (`openApp`).
 * - What draws on the page's canvas stays: `resize` (the app sizes the
 *   helper's plate from the canvas's box, below, and a window's size would
 *   redraw it past its surfaces), `frame`, `calls`, `visibility`, `media`,
 *   `handMark` (the app's ear is read on the page, beside its own marks,
 *   `macEar.ts`) and `draw` (the app's wall asks the helper's frames on its own display link).
 *   Since 13-native-6c-5 the page's plate (`plateWorker.ts`, its `door`)
 *   no longer posts any of them, `draw` apart, or `license`
 *   (`pageWords.ts`) under the door at all; the drops here are the backstop, and a "stays on
 *   the page" line for one of them means a new post skipped that list.
 * - `rect` crosses, for the app and not the helper (13-native-6b-14,
 *   `MAC_APP_WORDS`): the canvas's box in the web view's points is where the
 *   app puts its Metal layer under the page, and what it sizes the helper's
 *   surfaces from (a `resize` line of the frame lane, which reopens them and
 *   resizes the engine in one step). The app reads it and passes it no
 *   further: the helper's engine has its own canvas at the origin, and a box
 *   offset by the page's desk would move its pointer off the picture.
 * - What cannot cross as JSON stays: `earPort` (a `MessagePort`; the ear
 *   reaches the helper as `ear` messages instead: since 6b-15 the page reads
 *   the worklet's lent port itself, `macEar.ts`, and sends each new reading,
 *   sixty a second and on every hit) and a `picture` by bitmap. A picture
 *   by its pixels is text and crosses: the mark goes that way (PLAN 37x-12e),
 *   once when a logo is loaded, so Reveal logo has a logo to pour. A pour's
 *   frames are still bitmaps the page reads off its `<video>`, so a
 *   `picture` for the `pour` stays too, the null that ends one with it: the
 *   helper's engine was never sent a frame to stop pouring.
 * - The film's kind crosses in the app's own old form, `{ type: 'film' }`
 *   (`MAC_FILM_LINE`, 13-native-6b-3). In the set it is a command since
 *   50d-5e-2b, but the app says that line itself (its own film for a soak,
 *   DawnPlate.swift) and knows the page's by it, to keep the page's quiet
 *   under its own. So the line is written here and read back into the
 *   command (`filmCommand`) by the helper: both halves of the one old word
 *   in one file, until the app says the command. Its frames come from the app, which
 *   decodes the film into IOSurfaces (FilmFrames.swift) and names each
 *   frame's surface in a `picture` the helper opens on its own device. Where
 *   the app sends none (a build before 6b-3, or no film it can decode) the
 *   film's kind with no frame draws as no film: the plate's film mix waits
 *   on a frame with a size (`plateUniforms`'s `filmOn`), so nothing shows.
 * - `filmPlay` crosses to the app, which keeps it (13-native-6b-3b,
 *   `MAC_APP_WORDS`): the page's film transport (which file, playing or
 *   paused, where, how fast), for the app's own decoder to follow, so the
 *   desk's film reaches the Metal plate as the app's IOSurfaces. The helper
 *   never sees it: its frames are the app's `picture` lines.
 * - `license` stays: the helper reads no page storage.
 * - `copies` and `copied` stay (50d-5e-8): they are for the page's copies
 *   off the canvas a web worker draws on; the helper draws on none.
 * - `take` stays (PLAN 50c-2m): it tells a web worker that the page's take
 *   is asking its capture track for each image, which only a Chromium page
 *   does (`lib/takeFrame.ts`, `canAskFrames`). The app's page is WebKit and
 *   holds no such take, and the plate's page never posts the word under the
 *   door (`plateWorker.ts`), so the drop here is the backstop.
 * - Everything else goes as it is, the engine's `cover` (its word since
 *   50d-5e-1b, read by the helper's reader like any engine message) and the
 *   worker's own `tilt` and `retry` with it (`MAC_WORKER_WORDS`),
 *   which the helper's engine takes as the worker does, and `fingerMap` (`MAC_HELPER_WORDS`), which the helper
 *   keeps for its finger lane (13-native-6b-4, fingerLane.ts).
 */
import type { CommandMsg, FilmKind, OpenMsg } from './messages';
import type { ToWorker } from './workerLane';

/** The worker's own words (not the engine's shape) that the helper hands its engine as they are. */
export const MAC_WORKER_WORDS = ['tilt', 'retry'] as const;

/** The film's kind as the Mac app writes and reads it (see the header): the page's command is put in this form, and the helper reads the command back out of it. */
export interface MacFilmLine { type: 'film'; kind: FilmKind }
export const MAC_FILM_LINE = 'film';
export const filmCommand = (line: MacFilmLine, at: number): CommandMsg => ({ type: 'command', at, source: 'desk', command: { op: 'film', kind: line.kind } });

/**
 * The worker's words that cross for the Mac app itself, which reads them and
 * never hands them to the helper (see the header): `rect`, the page canvas's
 * box (13-native-6b-14), and `filmPlay`, the film's transport, which the app's
 * FilmFollow.swift plays in its own decoder (DawnPlate.swift's `filmPlay`
 * case, 13-native-6b-3b).
 */
export const MAC_APP_WORDS = ['rect', 'filmPlay'] as const;
/**
 * The worker's words the helper keeps for itself and never hands its engine
 * (13-native-6b-4): `fingerMap`, where the page's picture sits, which the
 * helper's finger lane (fingerLane.ts) maps Swift's fingers with.
 */
export const MAC_HELPER_WORDS = ['fingerMap'] as const;

/** One message for the helper: a JSON-safe line, or why it stays on the page. */
export type MacWire = { line: Exclude<ToWorker, { type: 'open' }> | OpenMsg | MacFilmLine } | { drop: string };

/** What the page's `post` hands the Mac app for one worker message (see the header). */
export function wireOf(m: ToWorker): MacWire {
  switch (m.type) {
    case 'open': {
      const open: OpenMsg = {
        type: 'open', width: m.width, height: m.height, dpr: m.dpr,
        target: { kind: 'surfaces', ids: [] }, role: m.role, settings: m.settings, desk: m.desk, counts: m.counts,
      };
      return { line: open };
    }
    case 'resize': return { drop: 'the app sizes the helper plate from the canvas\'s rect' };
    case 'rect': return { line: m };
    case 'frame': case 'calls': case 'visibility': case 'media':
      return { drop: 'a page canvas\'s, not the helper plate\'s' };
    case 'draw': return { drop: 'the app\'s wall asks the helper\'s frames' };
    case 'handMark': return { drop: 'the page\'s own ear takes the hand out before the line goes' };
    case 'earPort': return { drop: 'a port cannot cross; the ear goes as ear messages' };
    case 'picture':
      if (m.use === 'pour') return { drop: 'a pour\'s frames are the page\'s bitmaps, which cannot cross (13-native-6b-3 moves the film only)' };
      return m.picture.kind === 'bitmap' ? { drop: 'a bitmap cannot cross; pictures are the IOSurface lane (13-native-6b-3)' } : { line: m };
    case 'license': return { drop: 'the helper reads no page storage' };
    case 'take': return { drop: 'only a Chromium page asks a take\'s frames; the app\'s page holds no such take' };
    case 'canvas': return { drop: 'the helper draws on the app\'s own surfaces, not on a page\'s canvas' };
    case 'copies': case 'copied': return { drop: 'the page\'s copies off a worker\'s canvas; the helper\'s plate is not on one' };
    case 'command': return { line: m.command.op === 'film' ? { type: MAC_FILM_LINE, kind: m.command.kind } : m };
    case 'tilt': case 'retry': case 'fingerMap': case 'filmPlay':
    case 'hello': case 'settings': case 'desk': case 'hands': case 'cover': case 'gesture':
    case 'ear': case 'tempo': case 'scene': case 'render': case 'ask': case 'clock': case 'close':
      return { line: m };
    default: {
      // A new word on the worker's lane is decided here before it can be sent.
      const unseen: never = m;
      return { drop: `no Mac wire for ${(unseen as { type: string }).type}` };
    }
  }
}
