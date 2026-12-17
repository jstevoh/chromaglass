/**
 * The photosensitivity warning at the start of a show (PLAN 14r-7).
 *
 * What was decided: the flash guard (`lib/flashGuard.ts`) shipped on by
 * default on 2026-11-29 and the owner turned it off by default the same
 * morning, with "we can put a warning at the beginning of shows if needed".
 * The guard dims the whole wall whenever the music asks for a strobe, which
 * takes a look the performer chose away from them mid-set; a warning before
 * the show is what a broadcaster or a theatre does instead, and leaves the
 * picture to the performer and the choice to stay to the viewer. So this is
 * that warning, and the Flash Limit stays one switch away for a room that
 * wants it.
 *
 * What it is: a short card, centred in the top of the title-safe frame, up
 * for nine seconds when the Live Show goes on air or a recording starts (the
 * same moment the logo melts, `logoMeltCue`, so a film opens on both). Top
 * and not the middle, because the middle is where the melted logo lands and
 * a warning laid over the logo reads as neither; not the bottom left, where a
 * song's credit goes up (`songCaption.ts`). White letters on a dark band
 * rather than the caption's bare letters with a shadow: this card has to be
 * read by everyone, at once, over whatever the plate's first colours are,
 * and a band keeps its contrast whatever is under it (`drawShowWarning`).
 *
 * How long: seventeen words. Read aloud a card like this takes about five
 * seconds; read off a wall, by a room that was not looking at it when it came
 * up, the first second or two go to noticing it. Nine seconds of hold covers
 * a slow reader who started late. A quick fade in and a slower fade out, as
 * the caption's, since a hard cut on a 30 fps stream reads as a dropped frame.
 *
 * Who draws it: as the caption, two pictures need it and neither can see the
 * other. The screen's layer (`components/songCaptionLayer.ts`) and the live
 * stream's stage (`lib/liveStream.ts`) both call `drawShowWarning` with what
 * `showWarningNow` answers. The app's hook (`app/useShowWarning.ts`) is the
 * only writer. A take from the Record button is the plate's canvas as it
 * stands, which neither card is drawn into, so a take does not carry it
 * (PLAN 14r-8): the room sees it on the screen while the take starts.
 *
 * Not the plate's and not physics: the rule that nothing over the picture
 * may fake what the liquid does is about the liquid. A safety notice is a
 * card over the programme, as the caption is.
 */
import type { LogoMeltEdge } from './logoMelt';

/** The card's lines, top to bottom. */
export const SHOW_WARNING_LINES: readonly string[] = [
  'Photosensitivity warning',
  'This show contains flashing lights and fast-changing patterns',
  'that may affect people with photosensitive epilepsy.',
];

/** The fade in, the hold and the fade out, in ms. */
export const SHOW_WARNING_IN_MS = 300;
export const SHOW_WARNING_HOLD_MS = 9000;
export const SHOW_WARNING_OUT_MS = 700;
export const SHOW_WARNING_MS = SHOW_WARNING_IN_MS + SHOW_WARNING_HOLD_MS + SHOW_WARNING_OUT_MS;

/**
 * Whether this moment starts a show the warning should open: the switch on,
 * and the stream just gone on air or a recording just started. The logo's
 * own edge (`logoMeltCue`), so the two always open the same films: a stream
 * that drops and comes back is not a new show, and starting to record while
 * already streaming is a new film.
 */
export const showWarningCue = (was: LogoMeltEdge, now: LogoMeltEdge, on: boolean): boolean =>
  on && ((now.live && !was.live) || (now.recording && !was.recording));

/** How much of the card shows `ms` after it went up: 0 before and after, 1 through the hold. */
export function showWarningAlpha(ms: number): number {
  if (!(ms >= 0) || ms >= SHOW_WARNING_MS) return 0;
  if (ms < SHOW_WARNING_IN_MS) return ms / SHOW_WARNING_IN_MS;
  const out = ms - SHOW_WARNING_IN_MS - SHOW_WARNING_HOLD_MS;
  return out <= 0 ? 1 : 1 - out / SHOW_WARNING_OUT_MS;
}

let shownAt: number | null = null;
const listeners = new Set<() => void>();

/** Put the card up at `at` (performance.now()), from the start again if it is already up. */
export function showShowWarning(at = performance.now()): void {
  shownAt = at;
  for (const fn of listeners) fn();
}

/** Take the card down at once (a check's reset). */
export function clearShowWarning(): void {
  shownAt = null;
  for (const fn of listeners) fn();
}

/** The card's lines and how much of it shows at `now`, or null when it is not up. */
export function showWarningNow(now = performance.now()): { lines: readonly string[]; alpha: number } | null {
  if (shownAt === null) return null;
  const alpha = showWarningAlpha(now - shownAt);
  if (alpha <= 0) {
    if (now - shownAt >= SHOW_WARNING_MS) shownAt = null;
    return null;
  }
  return { lines: SHOW_WARNING_LINES, alpha };
}

/** Milliseconds since the active card went up, or null when no card is showing. */
export function showWarningElapsed(now = performance.now()): number | null {
  if (shownAt === null) return null;
  const ms = now - shownAt;
  if (!(ms >= 0) || ms >= SHOW_WARNING_MS) {
    if (ms >= SHOW_WARNING_MS) shownAt = null;
    return null;
  }
  return ms;
}

/** Told each time the card goes up or is taken down: the screen's layer starts its animation frames on it. */
export function onShowWarning(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/**
 * Draw the card into `ctx` over a picture `w` by `h`. The body is a
 * twenty-eighth of the picture's height (39 px on a 1080 line stream), the
 * heading a fifth bigger and bold, both narrowed so the longest line fits in
 * four fifths of the width on a tall picture. The band behind them is black
 * at 85% (`SHOW_WARNING_BAND`), chosen for the worst plate there is, pure
 * white. A canvas blends in encoded values, so the band over white is 0.15
 * of white's code value, a luminance of 0.019, and white letters on it are
 * (1 + 0.05) / (0.019 + 0.05) = 15 : 1, three times the 4.5 : 1 WCAG asks
 * of body text; at 70% the same sum is 8.5 : 1. The extra is for a stream's
 * encoder, which smears the band's edge into the letters at a low rate.
 * `npm run showwarning` reads the drawn card's band and letters off a bright
 * cream plate and off white (15.7 and 15.1 : 1, 2026-11-29).
 */
export const SHOW_WARNING_BAND = 0.85;

export function drawShowWarning(ctx: Ctx2D, w: number, h: number, lines: readonly string[], alpha: number): void {
  if (alpha <= 0 || lines.length === 0) return;
  const font = (px: number, bold: boolean) => `${bold ? 700 : 500} ${px}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  let body = Math.max(9, Math.round(h / 28));
  let head = Math.round(body * 1.2);
  ctx.save();
  const widest = () => Math.max(...lines.map((s, i) => { ctx.font = font(i === 0 ? head : body, i === 0); return ctx.measureText(s).width; }));
  const wide = widest();
  if (wide > w * 0.8) {
    const k = (w * 0.8) / wide;
    body = Math.max(7, Math.floor(body * k));
    head = Math.max(8, Math.floor(head * k));
  }
  const lead = Math.round(body * 1.35);
  const pad = Math.round(body * 0.8);
  const top = Math.round(h / 11);
  const textW = widest();
  const bandH = pad * 2 + Math.round(head * 1.35) + lead * (lines.length - 1);
  const bandW = textW + pad * 3;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = `rgba(0, 0, 0, ${SHOW_WARNING_BAND})`;
  ctx.fillRect(Math.round((w - bandW) / 2), top, Math.round(bandW), bandH);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  let y = top + pad + head;
  for (let i = 0; i < lines.length; i++) {
    ctx.font = font(i === 0 ? head : body, i === 0);
    ctx.fillText(lines[i], w / 2, y);
    y += i === 0 ? Math.round(head * 0.35) + lead : lead;
  }
  ctx.restore();
}
