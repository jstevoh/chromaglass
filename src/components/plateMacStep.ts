/**
 * The page's half of a stepped film from the Mac app (PLAN 13-native-film-1c).
 *
 * A stepped film (`--film-step <fps>`, mac/…/DawnPlate.swift, docs/filming.md)
 * draws one frame per step of a fixed show clock, however long each frame
 * takes to draw and encode, so a ten-second film is ten seconds of show even
 * when the Mac took three minutes to make it. 13-native-film-1 put the helper's
 * engine on that clock (`{"stepped": fps}`, scripts/dawnplate-host.mjs), which
 * is enough for the liquid: the solver, the dye, the engine's own Hue Journey
 * and acts all read the helper's `showNow()`. But in page mode the look is the
 * page's. Its automations (Evolve's drift, the look fades and dissolves, the
 * show sequencer, a song show, the blackout, row fades, the wall's look, the
 * glides) run in the web view, on the page's own show clock, and that clock was
 * still the wall's: a fade asked for four seconds took four seconds of the
 * wall, which on the MacBook Pro's page-mode plate (8.4 frames a second, PLAN
 * 13-native-film-1f) is thirty-four frames of a sixty-frame-a-second film, half
 * a second of show. The liquid was stepped and the look was not.
 *
 * Nearly every one of those automations already times itself with
 * `showInterval` and `showNow` (src/lib/showClock.ts), because the Song film
 * steps them the same way in Chromium (`useSongRender`). So the fix is not in
 * them but in the clock under them: while the app films, the page's clock is
 * fixed at the film's rate too, and it moves one step only when the app asks,
 * once before each frame the helper is asked to draw, so the page's step k and
 * the helper's frame k are the same moment of show:
 *
 * - `{"type":"stepped","fps":N}` from the app (on the page's first `open`):
 *   the page's clock is fixed at N, frame 0, the same origin as the helper's
 *   (`RENDER_ORIGIN_MS`). Answered `{"type":"steppedPage","fps","frame"}` so the
 *   app knows this page steps (an older page never answers, and the app then
 *   films as before rather than waiting on a step that never comes).
 * - `{"type":"showStep","frame":k}`: the clock is moved on until it is at frame
 *   k (one tick almost always; more when the page began late, so it catches
 *   up rather than lagging the helper for the rest of the film), inside
 *   `flushSync`, so every show interval that came due has fired and React has
 *   committed what it set, effects included, before the answer goes. Then the
 *   ride is laid once (`after`: plateWorker's ride lane, which otherwise lays
 *   on the page's animation frame, and so on the wall). Only then is
 *   `{"type":"showStepped","frame":k}` posted. Every line those posted went
 *   ahead of it through the same door, in order, and the app forwards them to
 *   the helper before it asks frame k, so frame k is drawn with the look as it
 *   stands at step k, not a wall's refresh later.
 *
 * The answer names the frame the clock is at, not the one asked, so the app
 * can tell a page that could not step (no fixed clock: -1) from one that did.
 */
import { flushSync } from 'react-dom';
import { beginFixedClock, fixedClock, tickFixedClock } from '../lib/showClock';

/** The app's two words for a stepped film (DawnPlate.swift's `say`), which the page's engine never hears. */
export const MAC_STEP_WORDS = ['stepped', 'showStep'] as const;

/**
 * At most this many ticks for one `showStep`: a page that began a minute of
 * sixty-a-second film late catches up in one answer, while a frame number gone
 * wrong (a stray line) cannot hold the page in a loop.
 */
const MOST_TICKS = 3600;

/**
 * One of the app's step lines, handled; false for any other line, which goes
 * on to the engine's hearer as before. `post` is the door's, `after` lays the
 * ride (or null before plateWorker has a ride lane).
 */
export function macStepLine(m: { type: string; fps?: unknown; frame?: unknown }, post: (line: string) => void, after: (() => void) | null): boolean {
  if (m.type === 'stepped') {
    const fps = Number(m.fps);
    // A second `open` (a page rebuilding its plate mid-film) is told again; the clock stays where it is.
    if (!fixedClock() && fps > 0 && Number.isFinite(fps)) beginFixedClock(fps);
    const c = fixedClock();
    post(JSON.stringify({ type: 'steppedPage', fps: c?.fps ?? 0, frame: c?.frame ?? -1 }));
    return true;
  }
  if (m.type !== 'showStep') return false;
  const want = Math.floor(Number(m.frame));
  const c = fixedClock();
  if (!c || !Number.isFinite(want)) { post(JSON.stringify({ type: 'showStepped', frame: -1 })); return true; }
  flushSync(() => {
    for (let n = 0; n < MOST_TICKS && (fixedClock()?.frame ?? want) < want; n++) tickFixedClock();
  });
  after?.();
  post(JSON.stringify({ type: 'showStepped', frame: fixedClock()?.frame ?? -1 }));
  return true;
}
