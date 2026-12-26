/**
 * A take: the show recorded the way the owner records it, with the app's own
 * Record button (the canvas and the sound, `useRecorder.ts`), shared by the
 * harnesses that watch the app over time (`npm run moving`, `npm run film`).
 * (Not `take.mjs`: that is `npm run take`, the performance recorder.)
 *
 * Why the Record button and not Playwright's page video. The page video is
 * the whole page at its own frame rate, with no sound, and the desk's meters
 * move with the music whether the plate does or not; the Record button gives
 * the plate alone, with the music in the same file, which is what "does it
 * move with the music" has to be measured on.
 *
 * Three things learned the hard way, each a silent failure:
 *
 *   - The round Record button is hidden while a desk is up, and a desk is up
 *     at the laptop sizes these run at, so everything goes through the command
 *     palette, as qa.mjs reaches things under a desk.
 *   - A palette row carries its key after its name ("Freeze the liquidF"), so
 *     the top row is matched on how it starts, and a wrong top row is an
 *     error, not a wrong command run quietly.
 *   - Without `--autoplay-policy=no-user-gesture-required` the band in a box
 *     never starts (nobody has clicked the page, so its AudioContext stays
 *     suspended), the recorder's audio track gives no data, MediaRecorder
 *     hands back an empty file, and the app quietly does not save it: no
 *     download, no error. `AUTOPLAY` is that flag, for `launchChromium`.
 */
import { untilFlowerFree } from './flowergate.mjs';
import { engineSideOf } from './engineside.mjs';
export const AUTOPLAY = '--autoplay-policy=no-user-gesture-required';

/** Before `goto`: the synthesised band plays instead of asking for a microphone. */
export const withBand = page => page.addInitScript(() => { try { sessionStorage.setItem('chromaglass-audio-source', 'simulated'); } catch {} });

/**
 * Resolves once the show's loop has beaten in every quarter second for two
 * seconds running, to `{ ok, waited, gap }`: seconds waited, and the longest
 * stretch with no beat that it saw.
 *
 * Why not a fixed wait. Every fresh Mac runner opens with a freeze of about
 * nine seconds a few seconds after load: no animation frames, no loop
 * heartbeat, while the page's timers keep firing (the depth check found it;
 * the likeliest reading, inferred, is Metal compiling the solver's pipelines
 * cold). A take started inside it is short by however much of it was left,
 * since a canvas that draws nothing gives MediaRecorder nothing: the first
 * film run lost 8.7 s of Classic's 120 that way and failed on its length,
 * which says nothing about Classic. A freeze that comes after this is still
 * in the take, and still fails it.
 *
 * Two steady seconds are not enough by themselves: they can be the two
 * before the freeze, whose start was seen once at about four and a half
 * seconds and is not known to be fixed. So it also waits until either a gap
 * of three seconds or more has been seen (the freeze, over) or `settle` ms
 * have passed since it was called, whichever is first; a page that never
 * freezes pays the settle once per load. The gap is returned so a caller
 * can print it, and the opening freeze is reported rather than hidden.
 *
 * Counted by `crash.beats()`, the loop's own heartbeat, as `npm run crash`
 * does, not by the stage's frames, which a grab can draw by itself. It is
 * null without `?debug`, and null never counts as a beat.
 *
 * It counts where the engine is (PLAN 50c-2f). Under `?engine=worker` the
 * page's crash log is one log for both threads (PLAN 50c-2c), but the worker
 * hands the page its frame count only twice a second (`carryTo` in
 * src/lib/crashLog.ts), so the page's `crash.beats()` steps every 500 ms.
 * This loop polls every 250 ms and wants nine strictly rising samples in a
 * row: on the page's copy every second sample repeats, nine in a row never
 * rise, nothing is ever steady, and the call waits its whole `limit` (45 s)
 * and goes on with `ok: false`, which a caller that only prints the number
 * never notices (a film run started 45 s late on a plate that had been
 * running for two). The worker's own counter rises every frame, so the loop
 * reads there. The first argument is whatever `engineSideOf` takes: an engine
 * side a harness asked for (`engineSide(page)`, as dyeprobe passes), or a
 * bare page, which is read where its address says its engine is, so a harness
 * that adds `engine=worker` to its own query needs nothing more. On the worker
 * path the engine's worker is waited for first, inside `limit`, because it is
 * made a little after the page's own load.
 *
 * `slowest` is for a caller whose plate is slower than the polls (PLAN
 * 50c-2i). dyeprobe read Clock Glass on a grid of 768, whose solver step is
 * 250 to 400 ms of the Air's GPU on the page and in the worker alike (50c-2q),
 * and there that plate drew 1.59 frames a second in its worker, evenly, the
 * longest gap 1.3 s. (Live it now reads a grid of 384, which keeps up; its
 * renders still ask for 768.) Two polls in three saw no new
 * beat, so nine in a row never rose, and the probe waited its 45 s and warned
 * that its readings "may be blind" when nothing was wrong with them (the
 * render of PLAN 12-tv-loops-5u-e, longest gap 0.8 s, was the same). Such a
 * caller says the longest time in seconds between two beats it still calls
 * running; steady is then nine beats seen, none further than that after the
 * one before, and the last no longer ago than that, so a plate that stops is
 * still refused. It is asked for and not the rule for everyone, because the
 * callers that film want a plate that keeps up, and one at a frame and a half
 * a second is no film: for them "never beat steadily" is the right word.
 * `every` in the answer is the seconds between two beats over those nine, for
 * the caller to print.
 */
export async function untilRunning(target, { limit = 45000, settle = 11000, slowest = null } = {}) {
  const side = engineSideOf(target);
  const t0 = Date.now();
  if (side.worker && !(await side.ready(limit).then(() => true, () => false))) return { ok: false, waited: (Date.now() - t0) / 1000, gap: 0, why: 'no engine worker' };
  // What is left of the limit and of the settle once the worker is found. Nine
  // polls 250 ms apart need about 2.25 s, so a worker found at the last moment
  // still gets 2.5 s (the call may run that much past `limit`, once) rather than
  // a window nothing can be steady in; and the settle counts from the call's own
  // start, so a late worker is not made to settle again from zero.
  const spent = Date.now() - t0;
  const left = Math.max(2500, limit - spent), settleLeft = Math.max(0, settle - spent);
  const r = await side.evaluate(async ({ limit, settle, slowest }) => {
    const t0 = performance.now();
    const beats = () => window.chromaglassDebug?.()?.crash?.beats?.() ?? null;
    const seen = [];
    let last = null, lastAt = t0, gap = 0;
    // The polls that saw a new beat, with when: what `slowest` is judged on.
    const rises = [];
    const beating = () => rises.length >= 9 && performance.now() - lastAt <= slowest * 1000
      && rises.slice(-9).every((b, i, r) => i === 0 || b.at - r[i - 1].at <= slowest * 1000);
    const steady = () => slowest !== null ? beating() : seen.length >= 9 && seen.slice(-9).every((b, i, r) => i === 0 || (b !== null && r[i - 1] !== null && b > r[i - 1]));
    const done = () => steady() && (gap >= 3 || performance.now() - t0 >= settle);
    while (!done() && performance.now() - t0 < limit) {
      const b = beats(), now = performance.now();
      // A count that falls is a plate made anew, or a stand-in going back and forth: what was seen before it says nothing of this one.
      if (b !== null && last !== null && b < last) rises.length = 0;
      if (b !== null && b !== last) { gap = Math.max(gap, (now - lastAt) / 1000); last = b; lastAt = now; rises.push({ n: b, at: now }); }
      seen.push(b);
      if (!done()) await new Promise((r) => setTimeout(r, 250));
    }
    gap = Math.max(gap, (performance.now() - lastAt) / 1000 * (steady() ? 0 : 1));
    const lately = rises.slice(-9), first = lately[0], final = lately[lately.length - 1];
    const every = lately.length > 1 ? (final.at - first.at) / 1000 / (final.n - first.n) : null;
    return { ok: done(), waited: (performance.now() - t0) / 1000, gap, every };
  }, { limit: left, settle: settleLeft, slowest });
  return { ...r, waited: (Date.now() - t0) / 1000 };
}

/** Run a command from the palette. Resolves once it has been chosen. */
export async function viaPalette(page, query) {
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(400);
  await page.evaluate((q) => {
    const input = document.querySelector('[data-testid="palette-input"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, q);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  }, query);
  await page.waitForTimeout(400);
  const row = await page.evaluate(() => document.querySelector('[data-row="0"]')?.textContent ?? '');
  if (!row.startsWith(query)) throw new Error(`the palette offered "${row}" for "${query}"`);
  await page.keyboard.press('Enter');
}

/**
 * Record `seconds` of the show into `file`. `cues` are palette commands to
 * run at given seconds into the take ({ at, query }); each comes back with
 * `ran`, the second it was actually chosen (the palette takes most of a
 * second, and a check that plants something must know where it landed).
 * Resolves to `{ ok, cues, t0, reason }`; `ok` is false when no file came
 * back, and `t0` is the wall-clock millisecond the take's second 0 is counted
 * from, so a page's own `Date.now()` samples can be placed on the take.
 */
export async function recordTake(page, seconds, file, cues = []) {
  // No take of a build that draws the flower (PLAN 31s-8, scripts/flowergate.mjs).
  await untilFlowerFree({ page });
  await viaPalette(page, 'Record: Plate video');
  const t0 = Date.now();
  const at = s => page.waitForTimeout(Math.max(0, t0 + s * 1000 - Date.now()));
  const ran = [];
  for (const c of [...cues].sort((a, b) => a.at - b.at)) {
    await at(c.at);
    await viaPalette(page, c.query);
    ran.push({ ...c, ran: (Date.now() - t0) / 1000 });
  }
  await at(seconds);
  const download = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  await viaPalette(page, 'Stop recording');
  const got = await download;
  if (!got) return { ok: false, cues: ran, t0, reason: 'no download within 20 s of Stop: an empty recording, or the recorder failed to start' };
  await got.saveAs(file);
  return { ok: true, cues: ran, t0 };
}
