/*
 * The Mac line's grade of the engine's draw gate (PLAN 13-native-7b): what
 * the engine made of the times the Dawn helper handed it.
 *
 * 13-native-7 moved the helper's frame times onto the display link's grid,
 * and `npm run dawnplate -- --app` grades them where the app measures them:
 * DawnPlate.swift's `frameClock`, the gaps between the times the helper
 * handed its engine against the link's own targets. A check-skeptic's
 * finding on that line was that it reads the hand-off and stops there. The
 * reason the grid matters is what the engine does with it: src/lib/drawGate.ts
 * measures the screen's refresh from those gaps (the median of the last
 * eight) and, on a 120 or 240 Hz screen with the solver at sixty steps a
 * second or fewer, draws once an image by turning down any offer under
 * 13.3 ms after the last drawn one. Times that scatter around the grid do two
 * things there that the hand-off's own numbers do not show: the refresh the
 * gate believes in drifts off the link's, and an offer that should have been
 * the next image's lands inside that 13.3 ms and is turned down as a second
 * frame of a refresh that already had its one (13-native-120c counted 133.5
 * frames a second on a 120 Hz screen the other way round). So this reads
 * the gate itself, through the lane's `read` in page mode (the helper's
 * `laneRead()` carries `app.report()`, whose `drawGate` is the engine's
 * debug report's: `refreshMs`, `drawn` and `skipped` by source, and
 * `onceAnImage`, `lastDraw` and the solver's `stepRate`), and sets the
 * item's two bars, with two more beside them that a check-skeptic's pass on
 * the first version asked for (the gate's own word on its rule, and the
 * offers counted against the link's refreshes; both are at the grade below):
 *
 *  - refresh: the gate's `refreshMs` within 1% of the link's (1000 /
 *    displayHz, which the app reads from the display link). The gate's
 *    figure is the median of its last eight gaps at the instant it is asked,
 *    so one reading can be caught on a stretch where the app passed
 *    refreshes by (an ask still unanswered when the next refresh came): the
 *    gaps there are two refreshes long and so is the median. The first run
 *    of this file's test showed it: with the app passing 15% of refreshes
 *    by, on times exactly on the grid, 1 run in 20 at 240 Hz and 3 in 20 at
 *    60 Hz read double at the one instant asked. That is the app's load,
 *    not the grid, and the hand-off's line already counts it. So the line
 *    reads the gate `GATE_READS` times (the app asks the lane again every
 *    few seconds and rewrites its results) and the bar is on the median of
 *    the readings; one reading is graded as it stands. Nine readings, since
 *    five were not enough in the test: one grid run in twenty at 60 Hz had
 *    three of its five caught double.
 *  - none skipped as a second frame in one refresh. One clock alone is
 *    turned down by one rule only, drawing once an image: on a 120 or
 *    240 Hz screen with the solver at sixty steps a second or fewer the
 *    gate turns down any offer under 13.3 ms after the last drawn one. On
 *    the grid that is the refresh after each drawn one at 120 Hz and the
 *    three after it at 240: a skip always follows a draw, and the next
 *    offer on the grid is a whole 16.7 ms from that draw and is drawn. So
 *    on the grid `skipped` is never more than (refreshes an image - 1) for
 *    each drawn frame, and less when the app passed a refresh by. Every
 *    skip past that count is an offer that should have been the next
 *    image's and was turned down because its time fell short of the grid:
 *    the image is shown a refresh late. The bar allows two, or 1% of the
 *    drawn frames if that is more, for the first frames before the gate
 *    has its eight gaps. Off those screens, or with the solver stepping
 *    faster than sixty, nothing is turned down by rule and any skip counts.
 *
 *    The rule in force is worked out here from the link's rate and the
 *    solver's step rate (the two things the gate's own rule reads), not
 *    taken from the report's `onceAnImage`. That flag is the gate's word at
 *    the instant asked, and it is false whenever its median is off a 120 or
 *    240 Hz refresh at that instant: a first version that trusted it
 *    counted 360 by-design skips as second frames in a run that passed 40%
 *    of refreshes by, on times exactly on the grid. The flag is still
 *    printed (in how many of the readings it stood), because a 120 Hz
 *    screen at sixty steps whose gate says "not once an image" in every
 *    reading is the scattered clock's own signature: the gate cannot see
 *    the screen for what it is and draws every refresh (13-native-120c
 *    counted 133.5 frames a second that way on the page's counter).
 *
 * Seven things make the reading no reading at all, and each fails the line
 * with its reason rather than passing on nothing: no gate in the lane's
 * answer (the helper was not started with `debug` in its query, or the run
 * was not page mode), a report with a field missing or counts that ran
 * backwards between readings (another helper answered), too few offers to
 * grade (under two seconds of the link's refreshes), a second clock
 * offering frames (a wall or a projector window: the gate then turns frames
 * down by its two-clock rule and the count above does not hold; this line
 * is for the show alone), a step rate that changed between readings (no one
 * rule then holds for the counts), no frame drawn between the first reading
 * and the last, and a gate offered under a quarter of the link's refreshes
 * in that window (`GATE_MIN_OFFER_SHARE`: its refresh is then its default,
 * a sixtieth of a second, which on a 60 Hz link reads as a perfect measure).
 *
 * What the skip bar cannot see, three things. On a 60 Hz screen one clock
 * alone is never turned down, however its times scatter, so there the
 * refresh bar bites, and the count of offers against the link's refreshes
 * catches a frame handed twice in one refresh (drawn there, not turned
 * down). On a 120 Hz screen times scattered so far that the gate
 * never settles on once an image are drawn every refresh, not turned down:
 * the refresh bar is what fails there, with the flag's count beside it. And
 * the count by rule is a ceiling, not the number the grid makes: a refresh
 * the app passed by is an offer the gate never had to turn down, so each one
 * is room for one short time to hide in. The test's hand-made fault (one
 * time in twenty 4 ms early) fails in every run when the app passes nothing
 * by, and passed in every run with 15% passed by (928 turned down under a
 * ceiling of 1104). The gate does not keep why it turned an offer down; a
 * count of offers turned down under half a refresh after the last offer
 * would close this and is the follow-up written in the plan log
 * (13-native-7b-2). Until then the text prints both counts and, when the
 * rule's count had room, how many second frames that room could hide, and the frame-clock line (the hand-off's own
 * gaps, `short` among them) still stands beside this one and does see a
 * time short of the grid.
 *
 * Pure, with no Dawn, no app and no process, so that
 * scripts/dawnplategatetest.mjs can run it in node on the real gate fed by
 * the real frame clock (`npm run dawnplategate`); the Mac reading is owed in
 * docs/plan/needs/13-native-7b-mbp.md.
 */

/** The gate's refresh may differ from the link's by this share of the link's. */
export const GATE_REFRESH_TOLERANCE = 0.01;
/** Offers needed before the counts are graded: this many seconds of the link's refreshes. */
export const GATE_MIN_SECONDS = 2;
/** Skips allowed past the rule's own count: this many, or this share of the drawn frames if more. */
export const GATE_SKIP_SLACK = 2;
export const GATE_SKIP_SLACK_SHARE = 0.01;
/** Readings of the gate the Mac line collects before it grades. */
export const GATE_READS = 9;
/**
 * Between the first reading and the last the gate must have been offered at
 * least this share of the link's refreshes, or its refresh figure is not a
 * measure: the gate answers with its default, a sixtieth of a second, when
 * no clock has offered a frame in the last quarter second, so a show that
 * has all but stopped reads exactly "60 Hz" and would pass on a 60 Hz link
 * with nothing measured (a check-skeptic finding: 180 offers 300 ms apart
 * graded ok). A quarter is far under any show that runs (the test's busiest
 * app passes four refreshes in ten by) and far over the one in fifteen at
 * which the default starts to answer.
 */
export const GATE_MIN_OFFER_SHARE = 0.25;

/**
 * The refreshes one image spans under the gate's once-an-image rule: 2 on a
 * 120 Hz link and 4 on a 240 Hz one while the solver steps sixty times a
 * second or fewer, else 1 (every refresh drawn). The windows are the gate's
 * own (src/lib/drawGate.ts `imageScreen`: a refresh within 0.15 ms of 8.33
 * or 4.17 ms; `onceAnImage`: sixty steps or fewer); the test holds the two
 * together by asking the real gate on the grid.
 */
export const GATE_IMAGE_SLACK_MS = 0.15;
export function gateImageEvery(displayHz, stepRate) {
  if (!(stepRate <= 60)) return 1;
  const ms = 1000 / displayHz;
  if (Math.abs(ms - 1000 / 120) <= GATE_IMAGE_SLACK_MS) return 2;
  if (Math.abs(ms - 1000 / 240) <= GATE_IMAGE_SLACK_MS) return 4;
  return 1;
}

const count = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/**
 * Grade a run's readings of the gate. `reads` is `lane.app.drawGate` from
 * the app's results, once for each time the app asked the lane (oldest
 * first; one reading is allowed, and `drawGate` alone is taken as one),
 * `displayHz` the link's refresh rate as the app reports it
 * (`frameClock.displayHz`), `stepRate` the solver's step rate from the same
 * report (what the gate's rule reads). Returns `{ ok, refreshOk, skipsOk,
 * ruleOk, countOk, graded, windowed, text, ... }`; `graded` is false when
 * there was nothing to grade, and then `ok` is false too. `windowed` is
 * true when there were two readings or more, each with the time of its last
 * drawn frame: only then are the offers counted against the link's
 * refreshes and a stalled gate told from a measured one, so a caller that
 * means to bar a run (the Mac line) asks for `ok && windowed`.
 */
export function gateGrade({ reads, drawGate, displayHz, stepRate } = {}) {
  const none = (why) => ({ ok: false, graded: false, windowed: false, refreshOk: false, skipsOk: false, ruleOk: false, countOk: false, text: `not graded: ${why}` });
  const all = Array.isArray(reads) ? reads : drawGate === undefined ? [] : [drawGate];
  if (!all.length || all.some((r) => !r || typeof r !== 'object')) return none('the lane\'s read holds no draw gate (page mode, with CG_HELPER_QUERY=?debug, is what carries it)');
  if (!(typeof displayHz === 'number' && displayHz > 0 && Number.isFinite(displayHz))) return none(`the app reported no refresh rate for its link (${displayHz})`);
  if (!(typeof stepRate === 'number' && stepRate > 0 && Number.isFinite(stepRate))) return none(`the report holds no step rate for the solver (${stepRate}), which the gate's rule reads`);
  const rows = all.map((r) => ({
    drawn: count(r.drawn?.frame), skipped: count(r.skipped?.frame), drawnAsk: count(r.drawn?.ask), skippedAsk: count(r.skipped?.ask),
    refreshMs: count(r.refreshMs), once: r.onceAnImage, lastDraw: count(r.lastDraw), stepRate: r.stepRate,
  }));
  // The time of the last drawn frame is what turns two readings into a
  // window, so it is asked of every reading once there is more than one.
  const bad = rows.findIndex((r) => r.drawn === null || r.skipped === null || r.drawnAsk === null || r.skippedAsk === null || r.refreshMs === null || typeof r.once !== 'boolean' || (rows.length > 1 && r.lastDraw === null));
  if (bad >= 0) return none(`the gate's report is missing a field (${JSON.stringify(all[bad]).slice(0, 200)})`);
  // The rule is worked out from one step rate, so a run whose readings carry
  // two (the governor moved the solver across sixty mid-run) has no one rule
  // to be counted against: say so instead of grading it by the last.
  const rates = [...new Set(rows.map((r) => r.stepRate).filter((v) => v !== undefined && v !== null))];
  if (rates.length > 1 || (rates.length === 1 && rates[0] !== stepRate)) return none(`the solver's step rate changed during the run (${[...new Set([...rates, stepRate])].join(', ')} steps a second), so no one rule holds for its counts`);
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].drawn < rows[i - 1].drawn || rows[i].skipped < rows[i - 1].skipped) {
      return none(`the gate's counts ran backwards between readings ${i} and ${i + 1} (${rows[i - 1].drawn} then ${rows[i].drawn} drawn), so they are not one engine's`);
    }
  }
  const last = rows[rows.length - 1];
  const { drawn, skipped, drawnAsk, skippedAsk } = last;
  const linkMs = 1000 / displayHz;
  const offers = drawn + skipped;
  const counts = `${drawn} drawn and ${skipped} turned down of the show's ${offers} offers`;
  if (drawnAsk + skippedAsk > 0) return none(`a second clock offered ${drawnAsk + skippedAsk} frames (${drawnAsk} drawn, ${skippedAsk} turned down), so the gate's two-clock rule was in force; ${counts}`);
  const need = Math.ceil(GATE_MIN_SECONDS * displayHz);
  if (offers < need) return none(`${counts}, under the ${need} that ${GATE_MIN_SECONDS} s of a ${displayHz.toFixed(1)} Hz link make`);

  // The window: the link's refreshes between the first reading's last drawn
  // frame and the last reading's, against the offers the gate counted
  // between the two. The counts run a little past each reading's last draw
  // (the offers turned down after it, `every - 1` at most), which the count
  // bar's slack below allows for.
  const first = rows[0];
  const windowed = rows.length > 1;
  const spanMs = windowed ? last.lastDraw - first.lastDraw : 0;
  const between = windowed ? offers - (first.drawn + first.skipped) : 0;
  const refreshes = spanMs / linkMs;
  if (windowed && !(spanMs > 0)) return none(`the gate drew no frame between its first reading and its last (${counts}), so the readings are one reading`);
  if (windowed && between < GATE_MIN_OFFER_SHARE * refreshes) {
    return none(`the gate was offered ${between} frames in the ${Math.round(refreshes)} refreshes between its first reading and its last, under ${100 * GATE_MIN_OFFER_SHARE}% of them, so its refresh is its default and not a measure; ${counts}`);
  }

  const refreshMs = median(rows.map((r) => r.refreshMs));
  const off = Math.abs(refreshMs - linkMs) / linkMs;
  const refreshOk = off <= GATE_REFRESH_TOLERANCE;
  const every = gateImageEvery(displayHz, stepRate);
  const byRule = (every - 1) * drawn;
  const slack = Math.max(GATE_SKIP_SLACK, Math.ceil(GATE_SKIP_SLACK_SHARE * drawn));
  const second = Math.max(0, skipped - byRule);
  const skipsOk = second <= slack;
  // What the rule's count left unused: each refresh the app passed by is an
  // offer the gate never had to turn down, so that many second frames could
  // have been turned down in this run without `second` moving. It is printed,
  // not barred (a count kept by the gate itself is the follow-up,
  // 13-native-7b-2), so that a pass is never read as "none" when it is
  // "none that this count could see".
  const room = Math.max(0, byRule - skipped);
  // The gate's own word on the rule, against the rule worked out here. On a
  // real gate the two part only when its median is off the screen's refresh
  // (and then the refresh bar fails too) or when the gate reads another step
  // rate than the report holds; a first version printed the count and
  // barred nothing, so a 120 Hz gate at sixty steps that never once drew
  // once an image passed on counts made by hand (a check-skeptic finding).
  const once = rows.filter((r) => r.once).length;
  const ruleOk = every > 1 ? once * 2 >= rows.length : once * 2 <= rows.length;
  // Offers against the link's refreshes. On a 60 Hz screen, or with the
  // solver past sixty steps, nothing is turned down, so a second frame in
  // one refresh is drawn and neither bar above sees it; what it cannot hide
  // from is the count, since the link made only so many refreshes in the
  // window. Offers past them are frames the helper handed twice in one
  // refresh. The bar is the skip bar's (two, or 1% of the refreshes) plus
  // the `every - 1` the counts run past a reading's last draw. Like the skip
  // bar it is a ceiling: a refresh passed by is room for one double to hide
  // in, so offers and refreshes are both printed.
  const outran = windowed ? Math.max(0, Math.round(between - refreshes)) : 0;
  const countSlack = Math.max(GATE_SKIP_SLACK, Math.ceil(GATE_SKIP_SLACK_SHARE * refreshes)) + (every - 1);
  const countOk = !windowed || outran <= countSlack;
  const of = rows.length > 1 ? `the median of ${rows.length} readings (${rows.map((r) => r.refreshMs.toFixed(2)).join(', ')})` : 'one reading';
  const rule = every > 1 ? `once an image, ${every} refreshes each, so up to ${byRule} by rule` : 'every refresh drawn, so none by rule';
  const unseen = room > slack ? `; the rule's count had room for ${room} more, so up to that many second frames could have been turned down unseen in this run` : '';
  const window = windowed
    ? `${between} offers in the ${Math.round(refreshes)} refreshes between the first reading and the last: ${outran} more than the link made (bar ${countSlack})`
    : 'one reading, so no window to count offers against the link\'s refreshes in';
  const text = `the gate works to ${refreshMs.toFixed(3)} ms, ${of}, against the link's ${linkMs.toFixed(3)} ms (${displayHz.toFixed(1)} Hz, ${(100 * off).toFixed(2)}% off, bar ${100 * GATE_REFRESH_TOLERANCE}%); ` +
    `${counts} (${stepRate} steps a second: ${rule}): ${second} turned down beyond the rule's count (bar ${slack})${unseen}; ` +
    `${window}; ` +
    `the gate said once an image in ${once} of ${rows.length} reading${rows.length > 1 ? 's' : ''} (${every > 1 ? 'the rule asks for half or more' : 'the rule asks for under half'})`;
  return { ok: refreshOk && skipsOk && ruleOk && countOk, graded: true, windowed, refreshOk, skipsOk, ruleOk, countOk, every, second, slack, room, outran, countSlack, between, refreshes, off, offers, once, refreshMs, text };
}
