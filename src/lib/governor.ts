import { isGlobalAmbientMode } from './ambient.ts';
import type { QualityRung } from './platform';
import { Cadence } from './stepClock';
import { CarryWatch, type CarryReading } from './carryWatch';
import { StepRates } from './stepRates';

/**
 * Frame-time governor: picks the quality rung the machine can actually hold.
 *
 * "Auto" used to mean the largest grid the GPU could *allocate*, which is the
 * wrong question — an integrated GPU allocates 512² happily and then crawls.
 * This watches the real frame interval and walks a ladder of rungs: down
 * quickly when frames are being dropped, up slowly when there's clear room.
 *
 * Two rules keep it from hunting. A rung that failed is not retried until
 * the machine has run fast for a long stretch (the hardware hasn't changed,
 * but the load may have: another tab, a camera app, a held tool), and every
 * move is followed by a settling period before the next judgement, long
 * enough for the new grid to be allocated and the caches to warm.
 */

/** Frames slower than this are being dropped on any display: step down. */
const SLOW_MS = 22;
/**
 * Only climb when frames are at 60 Hz with JS work well under budget. The
 * 60 Hz interval is 16.7 ms and the average sits at 17.0–17.5 with the
 * jitter, so the line is drawn clear of it; between FAST and HOLD the
 * climb clock holds rather than resets, so one long frame in ten seconds
 * does not keep a machine at its start rung for ever.
 */
const FAST_MS = 18.5;
const HOLD_MS = 20;
/**
 * The GPU's budget for a frame of a 60 Hz screen (ms), measured (PLAN 53-5b,
 * 2026-12-06): on the owner's Air, headed Metal Chromium, Classic at sixty
 * steps so that every frame carries one step and the frame's work is the
 * step and the drawing, binned a second at a time under the load of other
 * jobs. Missed refreshes were 2.8 % of the seconds at 11 ms of work (4.6 %
 * by the step and the drawing timed apart), 6.2 % at 12, past `MISS_SHARE`,
 * and 15 % at 13; cool and alone it held none missed up to 13.9 ms. So 11 ms
 * is the most a 60 Hz frame holds with the Mac busy, 66 % of the refresh,
 * the rest the compositor's and the timestamps' under-count. It was 9 from
 * the first governor, a guess with room; 53-5b-2 raised it, and 53-5b-3
 * holds every screen to it, the frame and the second both (below).
 */
const WORK_BUDGET_MS = 11;
/**
 * One line for the GPU's frame on every screen, read twice (PLAN 53-5b-3):
 * no frame's work past `WORK_BUDGET_MS`, and the average frame no more than
 * `lineAt` of the screen's refresh, which is that same 11 ms on a 60 Hz
 * screen. A state is priced at the larger of the two against 11 (`priceOf`).
 * It replaces the three numbers the budget was before, 11 ms at sixty steps
 * on a 60 Hz screen, 9 at thirty there (`THIRTY_BUDGET_MS`) and 54 % of a
 * faster screen's refresh (`FAST_SCREEN_SHARE`).
 *
 * Why two readings. 53-5b measured 11 ms on the owner's Air with every frame
 * stepping, where the frame and the average are the same frame, so the
 * number says both at once and cannot say which mattered. They part where
 * frames alternate, a step in some and none in the others, thirty steps on a
 * 60 Hz screen and sixty on a 120 Hz one, and there each has failed alone:
 *
 *   - The frame. Chemical Clock at 384² and thirty steps on the Air (12-09)
 *     averaged 8.4 to 10.5 ms, under 11, with its stepping frames done 13.0
 *     ms after submit at p50 and 16.6 at p90, and missed 50 refreshes in a
 *     second. The average had room; the frame with the step did not reach
 *     its refresh, and a frame that misses its vsync is a held image
 *     whatever the frame after it costs.
 *   - The second. Lava Lamp at 1024² and sixty steps on the owner's 120 Hz
 *     Mac (12-07) asked 1.3 + 12.8 ms of every other frame, 7.7 ms of 8.3
 *     on average: the GPU 94 % busy, every frame done five refreshes after
 *     its submit, 1745 misses a minute. No one frame needs to be long for
 *     that; a queue that does not drain is enough.
 *
 * The frame's line is a time, not a share of the refresh, because that is
 * what the two Macs agree on. On the 120 Hz Mac Lava at 768² had stepping
 * frames of 7 to 8.5 ms, one a whole refresh long, and missed none, pinned,
 * quiet and recording, and Chemical Clock's 1024² stepping frames of 7.4 ms
 * held (2 a minute); on the Air the Clock's of 13 missed. 11 ms is under the
 * one and over the others. As a share of the refresh (the Air's 66 %, 5.5
 * ms of 8.3) it would have refused the 768² that 47p-7c-2r won for Lava.
 *
 * The average's line is the GPU's share of a refresh less a cost every
 * refresh pays: `lineAt(R) = (WORK_BUDGET_MS + FRAME_RESERVE_MS) × R / 16.7
 * − FRAME_RESERVE_MS`. A share alone cannot be both machines' number: the
 * Air holds 66 % of a 60 Hz refresh (53-5b), and the 120 Hz Mac's readings
 * put its edge between Lava's 768² at 4.6 ms of 8.3, held, and the Clock's
 * 1024² at 5.6, left with 83 misses (47p-7c-2r run4), about 54 %, the 4.5
 * ms 47p-7c-2n held it to. Work the screen pays once a refresh whatever the
 * plate does is what takes a larger share of a shorter refresh: the
 * browser's own compositing of the page and the canvas, the window
 * server's, and the plate's passes the timestamps do not cover. 2 ms a
 * refresh puts the line through both: 11.0 ms at 60 Hz and 4.47 at the
 * Mac's 120.5. It is a fit to two machines, each measured, and not a reading
 * of that cost itself (PLAN 53-5b-4).
 *
 * The reading came after (53-5b-4, 12-18, `npm run framecost` at 120.5 Hz,
 * six looks and screens): the GPU's lag behind submit less the governor's own
 * work figure was 2.2 to 2.7 ms in every case, and no refresh was missed in
 * any of them with this 2 ms. That difference is not the cost a refresh pays
 * but an upper bound on it: the lag also holds the time a frame waits behind
 * the one before it, which the work figure leaves out. So the reading puts
 * the cost at or under 2.2 to 2.7 ms, and the fit's 2 sits just under that,
 * where a cost that is all of the gap minus a little queueing would be.
 * 53-5b-5 asked whether to raise it to the reading, and the 120 Hz replays
 * say no. `npm run rungs` holds 202 of 202 only from 2.0 to 2.05 ms (swept
 * 12-19 in steps of 0.05): at 1.95 or less the line at 120.5 Hz rises past
 * mid's 4.5 ms and mid takes 120 steps a 120 Hz frame cannot carry (46e-4);
 * at 2.1 Lava Lamp's quiet 512², read dear, no longer climbs to the 768² it
 * held on the owner's Mac with no misses (47p-7c-2r), at 2.15 Classic at 90
 * and 165 Hz ends lower than at 60 (46e-3), and at 2.45 and up the stored
 * second launch loses 768² too (47p-7c-2s). Those are outcomes measured on
 * the Mac at this 2 ms, so a reserve of 2.2 to 2.7 would trade frames the
 * Mac was seen to hold for a margin no reading showed it needed. Nor does
 * the reading ask for a reserve per refresh rate: at 60 Hz the reserve
 * cancels (the line is 11 whatever it is) and 120.5 Hz is the only other
 * screen read, so one number is all two machines can say. What would move
 * it is a 120 Hz run at the edge rung that misses where this line lets it
 * in, on the Mac's Metal path once the show draws there (53-5b-5a).
 *
 * What that leaves where. On a 60 Hz screen at sixty both readings are the
 * frame, and the line is 53-5b's 11 exactly; at thirty there the stepping
 * frame is the larger, which is the fix (the Clock's 384², 13 to 16 ms
 * stepping, priced over where its 8.7 to 10.2 average let it in). On the
 * 120 Hz Mac at sixty the frame can reach 11 ms only once the average is
 * past its line (it is the average twice less the drawing), so the average
 * decides there, as it did. Faster screens get a little less than 54 %
 * (144 Hz 3.4 ms of 6.9, 240 Hz 1.25 of 4.2), slower ones a little more
 * for the average and the frame's 11 for any frame.
 */
const SIXTY_HZ_MS = 1000 / 60;
const FRAME_RESERVE_MS = 2;
/**
 * How much over a whole number of steps a frame's share of them may read
 * before it is counted as one more (`priceOf`). Sixty steps on a screen
 * judged at 16.6 or 16.7 ms is 0.996 to 1.002 steps a frame, one step in
 * each frame and not two; on a 50 Hz screen sixty is 1.2, and one frame in
 * five does carry two.
 */
const STEP_SLACK = 0.05;

/** The average frame's line on a screen whose refresh is `refreshMs` (ms; `SIXTY_HZ_MS`). */
function lineAt(refreshMs: number): number {
  return (WORK_BUDGET_MS + FRAME_RESERVE_MS) * refreshMs / SIXTY_HZ_MS - FRAME_RESERVE_MS;
}
/**
 * How far behind its submits the GPU may run, in refreshes of the plate's
 * screen, before the plate is over its GPU whatever the timestamps say
 * (`lagMs`, PLAN 47p-7c-2n): read off `queue.onSubmittedWorkDone()`, the
 * time from a frame's submit to the GPU finishing everything queued up to it.
 *
 * What was measured (`npm run framecost`, the owner's new Mac, 120.5 Hz,
 * 12-07): Lava Lamp at 1024² and sixty steps had its stepping frames done
 * 47.5 ms after submit (p50), five and a half refreshes, its drawing frames
 * 27 ms, the whole GPU 94% busy, and Chromium missing 1745 refreshes a
 * minute, while the governor's average frame read 8 to 16 ms and moved
 * nothing. Classic at 512² on the same Mac: 7.5 ms (under one refresh), 0
 * misses; Chemical Clock at 1024²: 9.5 ms p50, 11.1 p90 (1.1 to 1.3
 * refreshes), 2 a minute. On the owner's Air, Classic at 384² over its GPU
 * (47p-7c-2f): 50 to 97 ms at 60 Hz, three to six refreshes.
 *
 * Two refreshes is the physical line: a frame done more than two refreshes
 * after its submit waited behind at least one whole other frame on the GPU,
 * which is a queue, and a queue that does not drain is a GPU asked for more
 * than a second's work a second. A plate that fits finishes each frame
 * within its own refresh or a little past it (Chemical Clock's 1.3 at
 * p90). And it sees what the timestamps cannot: passes nobody timed,
 * another app or a CI job on the same GPU, the compositor.
 *
 * A climb wants more: no queue at all, the frames done within a refresh and
 * a half on average, since the rung above costs more than this one.
 */
const LAG_BEHIND = 2;
const LAG_CLIMB = 1.5;
/**
 * A move made on the lag alone is a test of where the lag comes from, and
 * the lag has to answer it (PLAN 47p-7c-2n-b, `lagTest`, `lagOutside`).
 *
 * What was reported: a live show on the owner's MacBook Pro, the plate on
 * Auto, a projector window open beside it, every look drawn at 256² and
 * thirty steps a second, the bottom of the ladder, and never climbing back
 * through a whole set ("Auto — scaled to 256² to hold 30 fps"). Replayed
 * (`npm run rungs`), a lag that does not come from the plate's own work, 25
 * ms at 120.5 Hz whatever the plate draws, does exactly that: under its
 * budget at every rung, the plate gave up its step rate at 4 s and then a
 * rung every four seconds to 256² at 16 s, and sat there for the rest of
 * the five minutes, since a climb waits for the lag to fall under a refresh
 * and a half and nothing the plate gives up makes it fall. The verdict
 * trusted the lag to be the plate's, which the comment above says is the
 * reading's virtue (it sees passes nobody timed, another app on the GPU,
 * the compositor) and is also its trap: of those, only the first is the
 * plate's to give.
 *
 * So the verdict checks itself. A queue that is the plate's is a queue of
 * the plate's frames, and its depth is capped, so its lag goes with the
 * time a frame takes: give up a fifth of the work and a lag that is ours
 * falls by about a fifth, and nearly all of it once the GPU is back under
 * its rate and the queue drains. After the settling period that follows a
 * move made on the lag, the lag is set against what it was before the first
 * of the moves made on it in a row: if it fell by less than half the share
 * the work fell (`LAG_FOLLOWS`), those moves bought nothing.
 *
 * No one move is enough to say so. A queue held at its cap reads the same
 * however far over its budget the GPU is, and only falls once the GPU is
 * back under it: on the Air Lava Lamp queues at 512² at sixty steps and at
 * thirty, at every pixel ratio, and at 384², and only 256² drains it
 * (rungs-held.mjs, 47p-7c-2x). So the plate goes on down, and only when the
 * row has reached the bottom of the ladder and still bought nothing is the
 * lag outside: there is nothing left the plate could give that would lower
 * it. Then every move in the row is undone at once, their failures struck
 * off so their retry clocks do not hold the plate down, and the lag they
 * read becomes the floor the plate is judged above (`lagOutside`), for
 * falling behind and for climbing. It costs one walk down the ladder, about
 * twenty seconds at the start of a show, against a whole show at its floor. A row ends at any other move, at a move that
 * drained the lag, and when the next move on the lag comes later than a
 * settling period after the last one was judged: two moves minutes apart
 * are two tests, not one.
 * The floor sinks back towards a lower reading (`LAG_OUTSIDE_K`, about four
 * seconds at 120 Hz), so closing the window that caused it gives the plate
 * its full sense of the queue again; it only rises by a test.
 *
 * Why not the obvious alternatives. Dropping the lag verdict would lose
 * Lava Lamp's queue, which nothing else saw. Raising `LAG_BEHIND` would
 * move the line without asking which side of it the plate is on: 25 ms is
 * three refreshes at 120 Hz, a real queue on one machine and a projector's
 * window on another. And a move whose work did not fall (a reading too
 * noisy, under a tenth) answers nothing, so it stands, as it always did.
 */
const LAG_FOLLOWS = 0.5;
const LAG_OUTSIDE_K = 0.002;
/**
 * A grid's step, measured, instead of guessed from its cells (PLAN 47p-7c-2r,
 * `stepAt`, `workAt`).
 *
 * What was reported: on the owner's new Mac (120.5 Hz, 12-07) Lava Lamp and
 * Chemical Clock both hold 768² with no refresh missed, pinned there, quiet
 * and recording; the governor kept both at 512². It priced 768² as 512²'s
 * step times the cells, 2.25, and that came to 5.61 ms a frame for Lava
 * (5.41 for the Clock) against a budget of 4.48. What the Mac measured was
 * 1.8 times for Lava and 1.0 for the Clock: at 512² the solver on that GPU is
 * mostly the cost of starting its passes, not of their cells, so a bigger
 * grid costs far less than its cells say. And from 768² to 1024² it costs far
 * more (5.6 and 2.7 times for 1.78 times the cells, the textures no longer
 * fitting the cache). No ratio of cells is right at both ends, on one GPU,
 * let alone every GPU; what each grid costs is a measurement.
 *
 * So each grid's step, as it stood once the plate had settled there, is kept
 * (`stepAt`), and a grid that has been measured is priced at what it cost.
 * One that has never been run is still priced by its cells, and tried anyway
 * when the plate has room to spare (`EXPLORE_UNDER` of the budget) and the
 * cells do not say it is far over (`EXPLORE_OVER`). A bigger grid runs the
 * same passes over more cells, so it cannot cost less than this one: the
 * try's floor is the work now, and the room is what a wrong guess has to
 * spend before it is seen. The Mac's readings (run5, 12-07, the governor's
 * own trail at 512²): Lava's work 2.7 to 3.0 ms of 4.48 quiet and 3.4 to 3.9
 * recording (the recorder's copy is drawing), the Clock's 2.8 to 3.2 and 3.0
 * to 3.3, so 0.9 lets both try while recording too; 768² priced at 5.0 to
 * 8.3 ms (1.12 to 1.85 of the budget: Lava's own 512² step read 3.6 ms in
 * one run and 6.2 in another, 12-08 run5, where 1.6 held it at 512² for
 * 200 s of a quiet run it held 768² in every other), so 2 lets them. Only
 * the one rung above the opening one is tried this way (below), so Lava's
 * 1024², priced the same 1.4 to 1.7 from 768², never is. A
 * try that settles well over the budget (`LEAVE_OVER`) goes back, and its
 * measured step keeps it from being tried again: Lava at 768² measured 4.6
 * ms quiet and recording (1.03 of the budget) and stays, the Clock's 1024²
 * (6.8 ms quiet, 1.52; 14.4 recording) does not.
 *
 * A step measured on another plate is not this one's. A look's layers are
 * the step, so when the step on the grid the plate is on stays more than
 * `MEMO_DRIFT` from what was kept for it for `MEMO_DRIFT_S`, the plate has
 * changed (a new look, a layer on, a GPU gone hot) and every grid's
 * measurement is let go: Lava's 768² step is about 7.8 ms and the Clock's
 * 4.0, so a change of look is seen. Held for seconds, because the average
 * is noisy: on one plate the Mac's read 3.6 to 5.0 ms at 512² over a minute
 * (up to 17% from its mean), and one hitch of 25 ms in the GPU's timing
 * moves it 25% for a few frames (the check-skeptic: a jump of one frame
 * cleared the memory, and the Clock went back to a 1024² it had measured
 * over). Five seconds, not three: starting the recorder on the Mac slows
 * every pass for about three (long frames of 100 to 140 ms, 12-08 run2).
 *
 * And only one rung of curiosity, from the rung the plate opened on. Past
 * that the cells say nothing either way:
 * on the Mac Lava's 512²→768² and its 768²→1024² both price at 1.4 to 1.7
 * of the budget, and the first holds (4.6 ms) while the second costs 24 ms a
 * step and misses 824 refreshes a minute (it was tried once in run2's
 * recording, 4 s at 19.7 ms of work). A rung further up is taken only where
 * its price, measured or by its cells, is under the budget, as before 2r.
 * That one rung is tried by its cells' price even once it has been measured,
 * when its retry clock (90 s, doubling) runs out: a reading taken in a
 * transient would otherwise shut it for the session. On the Mac (12-08
 * run2) the Clock climbed to 768² as the recorder started, the start's three
 * seconds read its step at about 26 ms, it left `over`, and 768² was priced
 * at 14.4 ms a frame for the rest of the session, a grid it holds at 3 to 4.
 * (Keeping the visit's lowest step instead, run3, priced the Clock's 1024²
 * at 4.18 ms of 4.48, its first seconds there, where it left at 6.3: the
 * Clock's cost there grows over the visit, so the lowest would have it back
 * at every retry.)
 */
const EXPLORE_UNDER = 0.9;
const EXPLORE_OVER = 2;
const LEAVE_OVER = 1.2;
const MEMO_DRIFT = 0.35;
const MEMO_DRIFT_S = 5;
/**
 * A measured grid this plate has left is taken again only where it prices
 * under `RETAKE` of the budget, and the one rung above the opening one is
 * tried again on its cells' price only if it was left more than
 * `SUSPECT_OVER` times over the budget (PLAN 47p-7c-2r).
 *
 * Every move costs the picture a freeze while the solver is rebuilt (100 to
 * 700 ms on the owner's new Mac, 47p-7c-2t), so a retry has to be worth one.
 * Chemical Clock's 1024² there costs about 7.7 ms a step for its first
 * seconds and 12 by the time it leaves (12-08 run4): measured on leaving,
 * priced with that moment's drawing, it came to 4.41 ms of 4.48, under the
 * budget, and it was taken again at the retry clock and left again, with
 * a 217 ms frame and 83 refreshes missed. At 0.85 that is not retaken.
 * And a rung left a little over (Lava recording, 768² left at 5.4 ms, 1.2)
 * is not a transient: what was measured stands. One left far over is (the
 * Clock's 768² left at 36 ms of work as the recorder started, 8 times): its
 * reading is suspect, so it is priced again by its cells.
 */
const RETAKE = 0.85;
const SUSPECT_OVER = 2;
/**
 * A rung's drawing, measured, instead of guessed from its pixels (PLAN
 * 47p-7c-2w-e, `drawAt`, `rungKey`).
 *
 * What was reported: on the owner's 120 Hz MacBook Pro Galaxy never drew at
 * two pixels to the point (`npm run toprung`, 12-12: 0% of its time, every
 * way), and the owner's eye reads one pixel on a Retina panel as "pixelated
 * and shitty". The governor priced the two-pixel rung as the one-pixel
 * drawing times its pixels, four: Galaxy's 2.8 ms at 512² and one pixel came
 * to 11.2, with a 3.4 ms step 14.6 against 11, and the rung was never tried.
 * What the Mac measured, pinned on each (`npm run framecost -- --display
 * native --query rung=1|2`, 12-12, origin/main 31c021e): the drawing 2.75 ms
 * at one pixel and 4.98 at two, 1.8 times for four times the pixels, the
 * whole frame 8.4 ms of GPU work and not one refresh of 120.5 Hz missed in
 * 24 s. The plate pass went 1.96 → 4.16 (2.1 times), and the particle splat
 * (0.8 ms) is drawn on the solver's grid at any pixels. So the four is a
 * ceiling, not an estimate: some of a drawing is the grid's and some is the
 * pass's own starting, as the step is mostly the cost of starting its passes
 * at 512² on that GPU (`stepAt`).
 *
 * So the drawing is kept per rung, grid and pixels, as the step is per grid,
 * and a rung that has been drawn on is priced at what it cost. The one rung
 * above the opening one that only adds pixels is tried by the same rules as
 * an untried grid (`EXPLORE_UNDER`, `EXPLORE_OVER`): Galaxy's opening rung
 * prices 6.1 of 11 and its pixels by four 14.6, under 22, so it goes, holds
 * at 8.4 and stays. A look whose drawing really is four times goes, settles
 * over `LEAVE_OVER` and comes back, its measured drawing then pricing it out
 * for as long as the look plays; and its grid is not counted left
 * (`leftAt`), since the grid held: only pixels went (`pixelsLeftAt`). One
 * left more than `SUSPECT_OVER` over is tried again as untried when its
 * retry clock runs out, as a grid is: a recorder starting, or another app
 * taking the GPU for a few seconds, is not what the pixels cost.
 */
const rungKey = (r: QualityRung): string => `${r.grid}@${r.dpr}`;
/**
 * A missed step: a frame interval that owes a step and a half or more, or a
 * frame that drew two steps (one the audience never saw). Either way the
 * liquid stops and then jumps (PLAN.md 14aa-3).
 *
 * This was `MISSED_MS = 25`, one and a half 60 Hz refreshes, and on a 60 Hz
 * screen all three are one line: its intervals are 16.7 or 33.3 ms, and the
 * 33 ms frame is the one that takes two steps. On other screens no line in
 * milliseconds is right, because one screen's on-time frame is another's
 * miss (`npm run rungs`, 46e, 46e-3, the replays of Poster, 1969 and
 * Classic's measured costs):
 *
 * - 120 Hz: sixty steps land every other refresh, and a frame that runs long
 *   comes back after three, exactly 25.0 ms, a step and a half owed. Vsync is
 *   regular to microseconds and Chrome's stamps read 25.0 every time, so
 *   `> 25` never counted it: Poster at one miss in eight gave sixty up after
 *   13.5 s, 60 s or never, 1135 steps drawn two to a frame in three minutes,
 *   where 60 Hz gives it up at 4.0 s. Hence a step and a half, drawn at 1.45
 *   so that a stamp rounded to exactly 25.0 is over it.
 * - 144 Hz: sixty steps land every 2.4 refreshes, so a plate on time has
 *   frames of two and three refreshes, 13.9 and 20.8 ms, and three is only a
 *   step and a quarter. The first version of this fix drew the line there,
 *   at 1.25 steps, exactly 20.83 ms: Chrome's rounding read 20.9 a third of
 *   the time and an on-time plate gave sixty up at 4.0 s (the check-skeptic's
 *   replay). But Poster's misses at 144 Hz are those same 20.8 ms frames (its
 *   on-time frame is two refreshes), so a duration cannot tell them apart;
 *   what tells them apart is the step clock, which falls behind and draws two
 *   steps in a frame. Hence the second half of the test, read from the count
 *   the loop passes (`stepsThisFrame`), and since 46e-5 the clock's `late`:
 *   a frame owing two steps now draws one and carries the other to the next
 *   frame (lib/stepClock.ts), so the count alone no longer says it was late.
 *   At 144 Hz such frames are rare (Poster: about 44 in three minutes), too
 *   rare to move the share, and the carry, not the governor, is what keeps
 *   them from drawing two steps in one image.
 * - 165 Hz: frames of three and four refreshes, 18.2 and 24.2 ms. Four is
 *   1.45 steps, over the line, and so Classic gives sixty up there, as it
 *   should: with main's 25 ms line it kept sixty and drew 1275 steps two to a
 *   frame in three minutes, Poster 535.
 */
const MISS_STEPS = 1.45;
/**
 * How much of the last second's frames may miss a refresh before a GPU over
 * budget gives up the step rate, and how fast that share follows: about forty
 * frames, so one collection pause or one busy tab moves it by a few hundredths
 * and fades, and one frame in five, which is what Poster, 1969 at sixty steps
 * on the owner's Mac drew, sits at 0.2.
 */
const MISS_SHARE = 0.06;
/**
 * The same line for missed refreshes at the floor of thirty (PLAN 47p-7c-2f),
 * drawn higher, at one frame in ten. There it costs a rung, which is seen and
 * which a plate over the climb budget does not get back this session, and the
 * overload it is for is not marginal: a GPU over its rate drops one refresh
 * in four to six (the owner's Air, Classic at 384², eight runs), a GPU under
 * it none, with nothing between. The ones and twos in a hundred that a
 * collection or the window server takes (the jitter run's 70 a minute on
 * Classic) stay under it however its average wanders: at 0.06 a true share of
 * three in a hundred crossed it within 13 s on every seed of the replay.
 */
const FLOOR_MISS_SHARE = 0.1;
/**
 * And followed over about two hundred frames, not forty: at forty, three
 * misses in a hundred bunch into four in forty often enough to cross even
 * one in ten (the replay: within 15 s on one seed in three, and every seed
 * at five in a hundred). Over two hundred a true share of one in twenty sits
 * four and a half deviations under the line, and an overloaded plate's one
 * in six still crosses it about four seconds after it starts.
 */
const FLOOR_MISS_K = 0.005;
const MISS_K = 0.025;
/** How long a verdict must hold before acting on it. */
const DOWN_AFTER_S = 1.5;
const UP_AFTER_S = 8;
/** Grace after any change, and after start, before judging at all. */
const SETTLE_S = 2.5;
/**
 * One frame this long is a tab coming back from the background, not a
 * measurement; three in a row is a machine that genuinely can't keep up, and
 * counts — clamped, so one number doesn't drag the average for ten seconds.
 */
const HUGE_MS = 500;
/**
 * A rung that failed is offered again after this long of fast frames; a
 * rung that failed while a tool was held (a press costs a burst of work
 * that says less about the rung) is offered again sooner.
 */
const RETRY_AFTER_S = 90;
const HELD_RETRY_AFTER_S = 30;
/**
 * And each time the same thing fails again, the wait before it is offered
 * again doubles, up to sixteen times (24 minutes) (PLAN.md 14j).
 *
 * Ninety seconds every time was a governor that never stopped hunting. A
 * machine that holds one rung and not the one above (a warm laptop, a phone)
 * climbed every minute and a half, dropped frames for the second and a half
 * it takes to judge a rung slow, stepped down and settled again: a grid
 * rebuilt twice and four seconds of stutter, 38 rung changes in half an hour
 * (`npm run rungs`, "hunting"). The first retry is as soon as it was, since a
 * load that went away (another tab, a held tool) should be won back quickly;
 * a rung that has failed four times is a fact about the machine. A failure
 * while a tool was held does not count toward the doubling: a press costs a
 * burst of work that says less about the rung.
 */
const RETRY_DOUBLINGS = 4;
/**
 * And it forgets: ten minutes on one rung, step rate and post level with no
 * move, and the counts for those and everything easier go back to nothing.
 * Without this a show that hunted early and then held its rung for an hour
 * lost it to one four-second burst and waited 24 minutes to have it back
 * (the check-skeptic's model of the first version; `npm run rungs`).
 */
const FORGIVE_AFTER_S = 600;
/**
 * How long the plate must hold one rung, with no move of any kind, before
 * that rung is kept as the one this GPU and look settle on (`held` in
 * `StepMemo`, PLAN 47p-7c-2s), the rung the next launch opens on.
 *
 * Why a hold and not the last rung measured: the memo outlives the session,
 * and the session can end anywhere. Chemical Clock on the Air tries 1024²
 * for under five seconds before it gives it back (`npm run rungs`, the
 * 47p-7c-2r lines), and retries it every 90 s and more; a launch that
 * opened on whatever rung the app was closed on would open on 1024² about
 * one close in twenty, and spend the first seconds of a show on a grid the
 * GPU cannot hold. Thirty seconds is six of those tries long and four
 * `UP_AFTER_S` windows: a climb that is going to be undone is undone well
 * inside it, and a show that has held its rung that long has found it.
 * Shorter than `FORGIVE_AFTER_S`'s ten minutes on purpose: that clock
 * forgives failures, which is a stronger claim than naming a rung to open on,
 * and a launch that is closed after five minutes should still teach the next.
 */
const HELD_AFTER_S = 30;

/**
 * How many solver steps a second to ask for (H2b, docs/roadmap.md).
 *
 * How far the liquid travels in a second is `steps per second × dt`. The loop
 * held the first at sixty and shrank the second for a slow look, so a plate
 * at Speed 0.012 ran the same hundred dispatches a step as one at 0.3 and
 * cost exactly the same. Holding `dt` and halving the rate is **the same
 * motion for half the work**, and the solver is most of a frame's GPU time.
 * Measured at 768² with two layers: a frame goes 38.6 ms → 16.8, and the
 * plate keeps *better* time — 29.8 of 30 steps where sixty managed 45.3 of
 * 60. A machine that cannot sustain sixty is already dropping steps, which is
 * slow motion; asking for thirty is not a compromise against that, it is a
 * repair of it.
 *
 * Two entries, and the floor is thirty for two reasons. Below about twenty to
 * twenty-five a plate stops flowing and starts stepping. And a rate that does
 * not divide the display's refresh is uneven in a way the number hides: at
 * forty-five on a 60 Hz screen three frames in four advance the liquid and
 * the fourth does not, which reads as judder at a rate the arithmetic calls
 * comfortable. Sixty and thirty both divide it.
 *
 * Thirty was watched on this M4 before it was wired to anything.
 */
export const STEP_RATES = [120, 60, 30];
/**
 * Where sixty sits in `STEP_RATES`, where every show starts and the most a
 * screen that is not 120 Hz is ever offered.
 *
 * 120 is above it for one kind of screen only (46e-4). Sixty steps on a
 * 120 Hz screen is sixty images, each drawn twice: the pointer and the timing
 * get smoother, the liquid does not. 120 steps is 120 images, and each step
 * half as long, which is the solver's time step halved, the more accurate
 * physics (the solver's `dt` is the step's `dtSeconds` times Speed,
 * fluidSimulation.ts, so the liquid travels the same distance in a second;
 * the per-step constants that counted steps where they meant seconds were
 * found with thirty, H2b, and 46e-4 read the rest). It doubles the solver's
 * work, so it is offered last, only while the plate is drawing every refresh
 * of a screen whose refresh is 120 (or 240) a second, only once no rung is
 * left to climb, and only if one step and the drawing fit in the same share
 * of a refresh as `WORK_BUDGET_MS` is of a 60 Hz one. Anywhere else it would
 * be uneven (120 on 144 Hz is five steps in six refreshes) or not seen at all
 * (two steps an image on 60 Hz).
 */
const SIXTY = 1;
/**
 * How near a whole ratio of 120 the plate's judged refresh must be, in
 * seconds. Chrome's stamps are rounded to 0.1 ms, so a 120 Hz refresh reads
 * 8.3 or 8.4 and a 240 Hz one 4.1 or 4.2. The first version held it to 1 %
 * of the ratio, which passed 8.3 and 8.4 but turned 240 Hz away whenever its
 * median read 4.1 (2.4 % short; the check-skeptic's light plate, `npm run
 * rungs`). The rounding is a fixed 0.05 ms either way whatever the screen,
 * so the slack is a fixed time too: 0.15 ms, three roundings' worth, and
 * 144 Hz (6.94 ms, 1.39 ms from 120's 8.33) and 165 Hz (6.06 ms, 2.1 ms from
 * 240's 4.17) are nowhere near it.
 */
const FAST_SLACK_S = 0.00015;

/**
 * The post chain's own level, spent before any rung while a heavy effect is
 * on (feedback, slit-scan): those passes are fill-bound, and a smaller solver
 * grid, all the rungs can offer, does nothing for them.
 *
 *   0  every pass at full resolution
 *   1  the heavy passes at half resolution
 *   2  the heavy passes off
 */
export type PostLevel = 0 | 1 | 2;

/** How many fed intervals the governor keeps for a harness: two seconds at 240 Hz and some. */
const FED_LOG = 600;
const MOVE_LOG = 64;

/** One move, as `moveLog` keeps it. */
export interface GovernorMove {
  /** Seconds, on the clock the governor is fed. */
  at: number;
  why: 'slow' | 'dropping' | 'fast' | 'memory' | 'screen' | 'carry' | 'over' | 'outside';
  rung: number;
  stepRate: number;
  post: PostLevel;
  /** The GPU's frame cost when it moved (ms), and, for a climb, what it predicted the new state would cost. */
  workMs: number;
  predictedMs: number | null;
}

/** Per-grid GPU step measurements kept across sessions for one GPU, look and solver build (PLAN 47p-7c-2s). */
export interface StepMemo {
  /** Grid size → measured solver step time (ms). */
  stepAt: Record<number, number>;
  /** Grid size → work/budget ratio when a climb to it was undone (`over` or `LAG_BEHIND`). */
  leftAt: Record<number, number>;
  /**
   * The rung the plate last held for `HELD_AFTER_S` with no move: what the
   * next launch on this GPU and look opens on (`openOnHeld`). Absent until a
   * rung has been held that long; dropped with the steps when they drift.
   */
  held?: { grid: number; dpr: number };
}

export class QualityGovernor {
  private index: number;
  private start: number;
  /** Rung index → when it last failed (seconds). */
  private readonly failed = new Map<number, number>();
  /** How many times each rung, post level and step rate has failed with no tool held: the doubling's count. */
  private readonly failCounts = { rung: new Map<number, number>(), post: new Map<number, number>(), steps: new Map<number, number>() };
  /** Timed rung failures remembered per ladder across `carry` rebuilds when a wall comes and goes (14c-governor). */
  private readonly carriedLadders = new Map<string, { failed: Map<number, number>; counts: Map<number, number>; steps: number; steppedDownStart?: number }>();
  /** Grids that could not be built (`failRung`, `Infinity`), remembered by grid across ladders (14c-governor). */
  private readonly carriedFailedGrids = new Set<number>();
  private emaFrame = 16.7;
  /*
    The frame interval as the step clock's catch-up reads it (`paceMs`):
    the same average as `emaFrame`, but never put back to "fine" by a move.

    `resetWindow` restarts `emaFrame` at 16.7 ms after every move so the
    governor does not judge its new rung or rate on the old one's slowness.
    The frame's catch-up cap read that same number (engine/frame/tick.ts),
    and to it 16.7 ms says the GPU keeps up, so the first frame after any
    move owed the full four steps a frame. Measured in the cloud on the
    software GPU (19ak-66i): frames 5 to 7 s apart at one step each, then a
    move, then four steps queued at once, 18 s of GPU work that a reload
    then waited for (the recording check's reload, 30 to 38 s against its
    30 s limit). A move changes what the next frames will cost, not what the
    GPU has just shown it costs, so the cap keeps hearing the frames as they
    come: a move down makes them faster, and this falls with them within a
    few frames (k 0.08 a frame, a quarter of a second at sixty).
  */
  private emaPace = 16.7;
  private emaWork = 4;
  /** The GPU's lag behind the frames' submits (ms, `LAG_BEHIND`), 0 while the engine cannot say. */
  private emaLag = 0;
  /** The lag that is not the plate's, found by a move that did not lower it (ms, `LAG_FOLLOWS`); judged above. */
  private lagOutside = 0;
  /**
   * The moves made on the lag in a row (`LAG_FOLLOWS`): the lag and work before
   * the first, where the plate stood, and the failures and counts each overwrote.
   */
  private lagTest: {
    lag: number; work: number; index: number; steps: number; stepped: boolean; judgedAt: number;
    undo: { which: 'rung' | 'steps'; at: number; failed: number | undefined; count: number | undefined }[];
  } | null = null;
  /** Whether the last move was made on the lag and waits for its settled lag (`lagWasOutside`). */
  private lagPending = false;
  /**
   * The plate's screen refresh (seconds), the cadence's last believed one,
   * kept when it stops believing: a plate missing one refresh in three reads
   * too irregular for the cadence (`Cadence.hear`), and that plate is the one
   * whose lag must be judged in its screen's refreshes. 0 until judged once.
   */
  private screenS = 0;
  /**
   * What one solver step costs the GPU, every layer together, and what a
   * frame's drawing costs without any (ms); 0 until the engine says. Measured
   * per step, not per frame, because at thirty steps on a 60 Hz display half
   * the frames take none, and a frame's cost then says nothing about what
   * sixty steps would cost (`workAt`).
   */
  private emaStep = 0;
  private emaDraw = 0;
  /** The rung those two were measured on: a move scales them to the new one before it measures again. */
  private costRung: QualityRung;
  /** Each grid's step as measured once the plate had settled on it (ms, PLAN 47p-7c-2r, `MEMO_DRIFT`). */
  private readonly stepAt = new Map<number, number>();
  /** Each rung's drawing as measured when its step was kept (ms, `rungKey`, PLAN 47p-7c-2w-e); this look's only. */
  private readonly drawAt = new Map<string, number>();
  /** How far over the budget each pixel rung was when it was left (`rungKey`, `SUSPECT_OVER`): `leftAt`'s, for pixels. */
  private readonly pixelsLeftAt = new Map<string, number>();
  /** Since when a rung above the opening one has cost more than `LEAVE_OVER` of the budget. */
  private overSince: number | null = null;
  /** Since when the step on this grid has been more than `MEMO_DRIFT` from the one kept for it. */
  private driftSince: number | null = null;
  /** How far over the budget each grid was when a climb to it was undone (`SUSPECT_OVER`). */
  private readonly leftAt = new Map<number, number>();
  /** The rung held `HELD_AFTER_S` with no move, kept for the next launch (`StepMemo.held`, PLAN 47p-7c-2s). */
  private held: { grid: number; dpr: number } | null = null;
  /** This governor opened on a held rung (`openOnHeld`) and has not moved since: the opening is still the memo's, not a verdict of its own. */
  private openedOnHeld = false;
  /** True while a look crossfade is handing over, so partial transition steps do not clear the incoming look's memo. */
  private handover = false;
  /** Called only when `stepAt` or `leftAt` changes, so `engine/governor.ts` can persist it without per-frame work. */
  onMemo: ((memo: StepMemo) => void) | null = null;
  /** The share of recent frames that missed a step (`MISS_STEPS`): owed a step and a half, or drew two. */
  private missShare = 0;
  /**
   * The share of frames that missed a refresh of the plate's own cadence
   * (an interval a refresh and a half or more of `cadence.refreshS`), which
   * at thirty steps is not `missShare`: there a missed refresh owes no second
   * step, so `missShare` never moves (PLAN 47p-7c-2f). Not followed while the
   * cadence is not believed (a plate drawing at its own pace has no refresh
   * to miss, and one missing a quarter of them is the average's to judge).
   */
  private refreshMissShare = 0;
  private slowSince: number | null = null;
  private droppingSince: number | null = null;
  private fastSince: number | null = null;
  private settleUntil: number;
  /** When it last moved anything (seconds), for `FORGIVE_AFTER_S`. */
  private lastMoveAt: number;
  private everSteppedDown = false;
  private hugeStreak = 0;
  private post: PostLevel = 0;
  /** Post level → when it last failed (seconds). */
  private readonly postFailed = new Map<number, number>();
  /** Index into `STEP_RATES`. */
  private steps = SIXTY;
  /** A step's cost at each rate (53-2b). */
  private readonly rates = new StepRates();
  /** The plate's own refresh, judged from the intervals it is fed, as the step clock judges it (46e-4). */
  private readonly cadence = new Cadence();
  /** Step-rate index → when it last failed (seconds). */
  private readonly stepsFailed = new Map<number, number>();
  /** This governor's own ambient switch; the page-wide one (`lib/ambient.ts`) counts too. */
  private ambientOwn = false;
  /** What `ambient` last answered, so a change in either switch is seen once, when it happens. */
  private ambientSeen: boolean | null = null;
  /** Ambient mode just turned off; give sixty steps a fresh settling window on the next `sample(..., now)`. */
  private ambientResetPending = false;
  /** Set each frame by the renderer: whether a heavy post pass is on. */
  heavyPost = false;
  /** What the carries said (PLAN 53-2, lib/carryWatch.ts): heard each frame (`hearCarry`), read by the moves below. */
  readonly carries = new CarryWatch();

  /**
   * Held on one rung, for measuring it (`?rung=`).
   *
   * `?sim=` pins the grid but not the rung: a pinned grid turns the governor
   * off, and a governor that is off renders at one device pixel whatever the
   * rung says. So the two halves of a rung could not be measured together,
   * and the half that was missing — the pixels — is the half this ladder
   * turns out to be wrong about. This holds the whole rung instead.
   */
  private readonly pinned: boolean;

  /**
   * `rungs` is public, read-only, so the Mac's smoke check can ask the running
   * show which ladder it is on: a stage's ladder has rungs at 0.75 of the
   * projector, which no laptop's ladder has (PLAN.md §14c), and nothing else
   * says whether the app handed the stage to the ladder at all.
   */
  constructor(readonly rungs: QualityRung[], start: number, now: number, pin = false) {
    this.index = Math.max(0, Math.min(rungs.length - 1, start));
    this.start = this.index;
    this.pinned = pin;
    this.settleUntil = now + SETTLE_S;
    this.costRung = this.rung;
    this.lastMoveAt = now;
  }

  /**
   * Build a governor for a new ladder while keeping the step-rate give-up and
   * failed-rung marks from `from` across a wall coming or going (PLAN 14c-governor).
   */
  static carry(from: QualityGovernor | null | undefined, rungs: QualityRung[], start: number, now: number, pin = false): QualityGovernor {
    const next = new QualityGovernor(rungs, start, now, pin);
    if (!from) return next;
    // The GPU's pace is the GPU's, whatever ladder it is now on: a carried rebuild keeps it (19ak-66i).
    next.emaPace = from.emaPace;
    const ladderKey = (rs: QualityRung[]) => rs.map((x) => `${x.grid}@${x.dpr}`).join(' ');
    for (const [k, v] of from.carriedLadders) {
      next.carriedLadders.set(k, {
        failed: new Map(v.failed),
        counts: new Map(v.counts),
        steps: v.steps,
        steppedDownStart: v.steppedDownStart,
      });
    }
    for (const g of from.carriedFailedGrids) next.carriedFailedGrids.add(g);
    const fromKey = ladderKey(from.rungs);
    const fromMem = next.carriedLadders.get(fromKey) ?? {
      failed: new Map<number, number>(),
      counts: new Map<number, number>(),
      steps: from.steps,
      steppedDownStart: from.everSteppedDown ? from.start : undefined,
    };
    fromMem.steps = from.steps;
    if (from.everSteppedDown) {
      fromMem.steppedDownStart = fromMem.steppedDownStart !== undefined
        ? Math.min(fromMem.steppedDownStart, from.start)
        : from.start;
    }
    from.rungs.forEach((r, i) => {
      const failedAt = from.failed.get(i);
      const count = from.failCounts.rung.get(i) ?? 0;
      if (failedAt === Number.POSITIVE_INFINITY) next.carriedFailedGrids.add(r.grid);
      if (failedAt !== undefined) {
        const prev = fromMem.failed.get(i) ?? -Infinity;
        fromMem.failed.set(i, Math.max(failedAt, prev));
      }
      if (count > 0) {
        const prev = fromMem.counts.get(i) ?? 0;
        fromMem.counts.set(i, Math.max(count, prev));
      }
    });
    next.carriedLadders.set(fromKey, fromMem);

    const nextKey = ladderKey(next.rungs);
    const mem = next.carriedLadders.get(nextKey);
    if (mem) {
      for (const [i, t] of mem.failed) next.failed.set(i, t);
      for (const [i, c] of mem.counts) next.failCounts.rung.set(i, c);
      if (mem.steppedDownStart !== undefined && mem.steppedDownStart < next.start) {
        next.start = mem.steppedDownStart;
        next.everSteppedDown = true;
      }
    }
    next.rungs.forEach((r, i) => {
      if (next.carriedFailedGrids.has(r.grid)) next.failed.set(i, Number.POSITIVE_INFINITY);
    });
    if (!pin) {
      while (next.index < next.rungs.length - 1 && next.failed.get(next.index) === Number.POSITIVE_INFINITY) {
        next.index += 1;
        next.everSteppedDown = true;
      }
      next.costRung = next.rung;
    }
    const ladderRungWaiting = mem !== undefined && [...mem.failed.entries()].some(
      ([i, t]) => Number.isFinite(t) && now - t < next.retryAfter('rung', i),
    );
    next.steps = ladderRungWaiting ? Math.max(from.steps, mem.steps) : from.steps;
    for (const [k, t] of from.stepsFailed) next.stepsFailed.set(k, t);
    for (const [k, c] of from.failCounts.steps) next.failCounts.steps.set(k, c);
    next.heavyPost = from.heavyPost;
    next.ambientOwn = from.ambientOwn;
    next.ambientSeen = from.ambientSeen;
    next.ambientResetPending = from.ambientResetPending;
    // What the carries said is the plate's, not the ladder's (PLAN 53-2): a wall coming does not make a press slower.
    next.carries.copyFrom(from.carries);
    // What each grid's step cost is the plate's too (PLAN 47p-7c-2r): a wall coming does not make a grid cheaper.
    for (const [grid, ms] of from.stepAt) next.stepAt.set(grid, ms);
    for (const [grid, ratio] of from.leftAt) next.leftAt.set(grid, ratio);
    next.held = from.held;
    // The lag outside the plate is the machine's (a projector's window, the compositor), not the look's: a new look does not test it again.
    next.lagOutside = from.lagOutside;
    next.handover = from.handover;
    next.onMemo = from.onMemo;
    return next;
  }

  get rung(): QualityRung {
    return this.rungs[this.rungIndex];
  }

  get rungIndex(): number {
    return this.ambient ? Math.max(this.start, this.index) : this.index;
  }

  /**
   * Ambient TV mode (PLAN.md 23.8 / 14j): a living-room show left running for
   * hours on a laptop or a TV box, where cool and quiet matter more than the
   * last rung of resolution. Two things change and nothing else does: the
   * solver asks for thirty steps a second (the floor of `STEP_RATES`, the same
   * motion for half the work), and the ladder never climbs above the rung the
   * show opened on. A machine that cannot hold the opening rung still steps
   * down, as ever.
   *
   * It is on when this governor was told (`setAmbient`) or when the page-wide
   * switch is. Reading it is also where a change is noticed: coming in, a rung
   * above the opening one is given up; going out, the step rate goes back to
   * sixty and the failed step rates are forgotten. That forgets that a machine
   * which had honestly stepped down to thirty before ambient mode must find
   * out again; restoring what it had would be kinder, but the Mac app's check
   * saw the governor step down during the window's full-screen transition and
   * then leave ambient mode stuck at thirty, so the exit starts clean.
   */
  get ambient(): boolean {
    const on = this.ambientOwn || isGlobalAmbientMode();
    if (this.ambientSeen === null) this.ambientSeen = on;
    if (on !== this.ambientSeen) {
      this.ambientSeen = on;
      if (on) {
        this.ambientResetPending = false;
        if (this.index < this.start) this.index = this.start;
      } else {
        this.steps = SIXTY;
        this.stepsFailed.clear();
        // Clear slowness/miss timers and EMAs built up during ambient mode so the
        // first frame back at sixty does not step straight down to thirty before
        // the exit gets a clean settling window (Mac ambient TV check).
        this.resetWindow(null);
        this.ambientResetPending = true;
      }
    }
    return on;
  }

  setAmbient(on: boolean): void {
    this.ambientOwn = Boolean(on);
    void this.ambient;
  }

  get failedCount(): number {
    return this.failed.size;
  }

  /**
   * The rung this machine opens a show on, below any this device has failed
   * at for good (out of memory, or a solver that would not start): a
   * function of the machine and not of the last few seconds of frame times.
   *
   * For a song render (VisualizerRender.begin), which has to draw the same
   * film from the same seed every time it is asked, and so cannot take its
   * grid from `rung`: that is wherever the governor happens to have climbed
   * or fallen to by the moment the render is pressed, and a plate on
   * another grid is another film. A render has no frame budget to keep, so
   * the only reasons not to use a rung are the ones this keeps: the machine
   * it is, and what it has already run out of memory at.
   */
  get openingRung(): QualityRung {
    return this.openingRungWithin(Number.POSITIVE_INFINITY);
  }

  /**
   * `openingRung`, and no larger than `cap` (the visualizer's out-of-memory
   * cap on the grid, `gridCapRef`): the largest rung at or below the
   * opening rung whose grid fits, rounded down to a rung so a render is
   * laid on a grid the ladder has, and the smallest rung when none fits.
   *
   * Why both: `failed` only remembers the rungs this governor failed at,
   * and the cap is the visualizer's memory of every shortage this session.
   * They part when the governor had already fallen below its opening rung
   * (a slow evening) and ran out of memory down there: the rung it failed
   * at is marked, but the opening rung above it, never tried since, is
   * not, and a render asked for it would allocate a grid larger than one
   * this GPU has just refused.
   */
  openingRungWithin(cap: number): QualityRung {
    let i = this.start;
    while (i < this.rungs.length - 1 && (this.failed.get(i) === Number.POSITIVE_INFINITY || this.rungs[i].grid > cap)) i++;
    return this.rungs[i];
  }

  get frameMs(): number {
    return this.emaFrame;
  }

  /** The frame interval (ms) the step clock's catch-up is capped by: `frameMs`'s average, not restarted by a move (19ak-66i). */
  get paceMs(): number {
    return this.emaPace;
  }

  /** The GPU's frame cost, a step's and the drawing's (ms), for the readout and `npm run stutter`. */
  get workMs(): number {
    return this.emaWork;
  }

  get stepMs(): number {
    return this.emaStep;
  }

  /** How far the GPU runs behind the frames' submits (ms), for the readout and `npm run framecost`. */
  get lagMs(): number {
    return this.emaLag;
  }

  get drawMs(): number {
    return this.emaDraw;
  }

  /**
   * The last moves as one line each, `12.4s dropping 512²/60 work 6.1 ms lag
   * 3.2 ms`, for the debug page's status and `npm run framecost`, which reads
   * the page every five seconds and so cannot see a move and the move back
   * between two reads (47p-7c-2n: on the 120 Hz Mac the plate ended two
   * rungs below its replay and nothing said which rule had taken it there).
   */
  get trail(): string[] {
    return [...(this.climbNote ? [this.climbNote] : []), ...this.moveLog.slice(-12).map(m => `${m.at.toFixed(1)}s ${m.why} ${this.rungs[m.rung]?.grid ?? '?'}²/${m.stepRate} work ${m.workMs.toFixed(1)} ms${m.predictedMs !== null ? ` (predicted ${m.predictedMs.toFixed(1)})` : ''}`)];
  }

  /**
   * Every move it made, with why and what the GPU was spending when it did,
   * the last `MOVE_LOG` of them: `npm run stutter` lays the plate's two-step
   * frames against these to say which move cost them.
   */
  readonly moveLog: GovernorMove[] = [];

  /**
   * Every interval it has been fed, counted, and the last `FED_LOG` of them,
   * for `npm run wall`. The average above cannot say what it was fed: it
   * rises fast and falls slowly, starts at 16.7 ms and goes back there on
   * every change of rung, so one reading of it passed a governor fed half a
   * refresh as often as one run in four, and failed a working one right
   * after a reset (the check-skeptic's model of #203's Mac run). The
   * harness takes the median of what was fed over its own window instead.
   */
  fedCount = 0;
  readonly fedLog: number[] = [];

  /** The post chain's level. Back to 0 whenever no heavy pass is on: there is nothing to spare. */
  get postLevel(): PostLevel {
    return this.heavyPost ? this.post : 0;
  }

  /** Solver steps a second to ask the loop for. */
  get stepRate(): number {
    return this.ambient ? STEP_RATES[STEP_RATES.length - 1] : STEP_RATES[this.steps];
  }

  /** Below where this machine started — the signal that it has less room than it looked. */
  get steppedDown(): boolean {
    return this.everSteppedDown && this.rungIndex > this.start;
  }

  /**
   * The GPU's latest lag behind a frame's submit (ms), heard after each draw
   * (`gpu/gpuLag.ts`, by the engine's `drawFrame`, engine/start.ts); 0 while
   * none has landed, negative once the device cannot say (47p-7c-2n,
   * `LAG_BEHIND`). Kept, like the carries' reading, until `sample` folds it
   * in, so the draws of a film render, which `sample` never sees, leave
   * only their last reading, averaged in at a tenth like any other.
   */
  hearLag(ms: number): void {
    this.lagNext = ms;
  }
  private lagNext = 0;
  /** Whether a lag has ever been folded in: the first is taken whole, every later one at a tenth, a move's reset included. */
  private lagSeen = false;
  /** The last time the climb clock ran out with nothing to climb to, and why (`trail`). */
  private climbNote = '';

  /** Each frame, before `sample`: what the solver's carries said (the renderer's `carry`, PLAN 53-2), heard on `sample`'s clock. */
  hearCarry(r: CarryReading | null | undefined): void {
    this.carryNext = r;
  }
  private carryNext: CarryReading | null | undefined = null;

  /**
   * Feed one frame. `frameS` is the interval since the previous frame,
   * `workMs` the JavaScript time this frame took; `now` in seconds; `held`
   * true while a tool is being held on the plate; `gpuMs` what the GPU spent
   * on this frame, where the engine can say (WebGPU's timestamp queries —
   * WebGL's timer queries count queue waits on ANGLE and lie, so that path
   * passes nothing and nothing changes for it). Returns true when the rung
   * changed and the caller should reconfigure.
   *
   * The budget is spent by whichever of the two is larger. On the WebGL path
   * the JavaScript time is a fair stand-in for the frame's cost, because the
   * draw calls are made from it. On WebGPU it is not: a frame is half a
   * millisecond of encoding whatever the machine is actually doing, so the
   * climb gate — "only go up when there is room to spare" — was satisfied at
   * every rung, and the governor would climb into a grid the GPU could not
   * hold, discover it a second and a half later, and come back down. With
   * the real number it does not set off.
   *
   * `stepMs` is what one solver step costs the GPU, every layer together, and
   * `steps` how many this frame took (`gpuMs` includes them). Where the engine
   * gives them, a climb is judged on what the state it climbs to would cost
   * (`workAt`), and not on what this one does (PLAN.md 14aa-3).
   *
   * `late` is the step clock's word that this frame owed two steps or more
   * (`StepClock.late`), whether it drew them or carried one to the next frame
   * (46e-5): with the carry, `steps` alone no longer says so.
   */
  sample(frameS: number, workMs: number, now: number, held = false, gpuMs = 0, stepMs = 0, steps = 0, late = false): boolean {
    if (this.lagNext < 0) this.emaLag = 0;
    else if (this.lagNext > 0) { this.emaLag += (this.lagNext - this.emaLag) * (this.lagSeen ? 0.1 : 1); this.lagSeen = true; }
    this.lagNext = 0;
    this.carries.hear(this.carryNext, now);
    this.carryNext = null;
    if (!this.ambient) {
      if (this.ambientResetPending) {
        this.ambientResetPending = false;
        this.lastMoveAt = now;
        this.settleUntil = now + SETTLE_S;
      }
      return this.judge(frameS, workMs, now, held, gpuMs, stepMs, steps, late);
    }
    // Ambient: judged as if already at the floor step rate, so it neither
    // gives up a step rate nor climbs one, and the step rate it had is put
    // back untouched. The ladder may not end above the opening rung.
    const rung = this.rungIndex;
    const post = this.postLevel;
    const rate = this.stepRate;
    const stepsHeld = this.steps;
    this.steps = STEP_RATES.length - 1;
    this.judge(frameS, workMs, now, held, gpuMs, stepMs, steps, late);
    this.steps = stepsHeld;
    if (this.index < this.start) this.index = this.start;
    return this.rungIndex !== rung || this.postLevel !== post || this.stepRate !== rate;
  }

  private judge(frameS: number, workMs: number, now: number, held: boolean, gpuMs: number, stepMs: number, steps: number, late: boolean): boolean {
    let frameMs = frameS * 1000;
    if (frameMs <= 0) return false;
    this.fedCount++;
    this.fedLog.push(frameMs);
    if (this.fedLog.length > FED_LOG) this.fedLog.splice(0, this.fedLog.length - FED_LOG);
    this.cadence.hear(frameS);
    if (this.cadence.refreshS > 0) this.screenS = this.cadence.refreshS;
    // Pinned: still average the frame, so the readout and the debug surface
    // report what this rung actually costs, but never move off it.
    if (this.pinned) {
      const kp = frameMs > this.emaFrame ? 0.25 : 0.08;
      this.emaFrame += (Math.min(frameMs, HUGE_MS) - this.emaFrame) * kp;
      this.emaPace += (Math.min(frameMs, HUGE_MS) - this.emaPace) * (frameMs > this.emaPace ? 0.25 : 0.08);
      this.emaWork += (Math.max(workMs, gpuMs) - this.emaWork) * 0.1;
      this.costs(gpuMs, stepMs, steps);
      return false;
    }
    if (frameMs > HUGE_MS) {
      if (++this.hugeStreak < 3) return false;
      frameMs = HUGE_MS;
    } else {
      this.hugeStreak = 0;
    }
    // Slow frames register faster than fast ones: a stutter is felt at once,
    // smoothness has to be sustained to count.
    const k = frameMs > this.emaFrame ? 0.25 : 0.08;
    this.emaFrame += (frameMs - this.emaFrame) * k;
    this.emaPace += (frameMs - this.emaPace) * (frameMs > this.emaPace ? 0.25 : 0.08);
    this.emaWork += (Math.max(workMs, gpuMs) - this.emaWork) * 0.1;
    this.costs(gpuMs, stepMs, steps);
    this.missShare += ((steps >= 2 || late || frameMs > MISS_STEPS * 1000 / STEP_RATES[this.steps] ? 1 : 0) - this.missShare) * MISS_K;
    const refreshMs = this.cadence.refreshS * 1000;
    if (refreshMs > 0) this.refreshMissShare += ((frameMs >= 1.5 * refreshMs ? 1 : 0) - this.refreshMissShare) * FLOOR_MISS_K;

    /*
      120 steps a second only while the plate draws every refresh of a 120 Hz
      screen (46e-4, `SIXTY`). Judged before the settling period, so a climb
      the plate cannot hold is let go within the quarter second the cadence
      takes to see it, not after two and a half seconds of every frame drawing
      two steps; and counted as a failure of the rate, so its retry clock and
      doubling hold it off as they do any rate, whether the GPU fell behind or
      the window went to a 60 Hz screen (where it is never offered anyway).
    */
    if (this.steps < SIXTY && !this.fastScreen()) {
      this.counted('steps', this.steps, now, held);
      this.steps = SIXTY;
      return this.moved(now, 'screen');
    }
    // Taken every frame, so a capped step from before a move or inside its settling is not acted on after it.
    const capped = this.carries.takeCapped();
    if (now < this.settleUntil) return false;
    // A move made on the lag, settled: undone where the lag did not follow the work down (`LAG_FOLLOWS`).
    if (this.lagPending && this.lagWasOutside(now)) return true;
    // The floor the test found falls with the lag when the machine frees up (`LAG_OUTSIDE_K`), so it does not hide the plate's own.
    if (this.emaLag < this.lagOutside) this.lagOutside += (this.emaLag - this.lagOutside) * LAG_OUTSIDE_K;
    this.remember(now);
    if (now - this.lastMoveAt >= HELD_AFTER_S) this.keepHeld();
    if (now - this.lastMoveAt >= FORGIVE_AFTER_S) this.forgive();

    /*
      A carry at the substeps' cap is overload (PLAN 53-2, lib/carryWatch.ts):
      the colour is falling behind its liquid, at whatever frame time. The
      grid steps down, which is fewer cells a step for the same liquid; the
      step rate never does, since half the rate is twice the cells a step.
      At once, not after a second and a half: a cap is a count, not a noisy
      average, and every capped step is colour left behind. Counted as any
      rung's failure (a held tool shortens its retry, as a press is what
      caps it), and the climb back waits on the peak (`fits` below), not
      only on the retry clock.
    */
    const smaller = capped > 0 ? this.smallerGrid() : -1;
    if (smaller > 0) {
      this.counted('rung', this.index, now, held);
      this.index = smaller;
      this.everSteppedDown = true;
      return this.moved(now, 'carry');
    }

    /*
      Frames that keep missing a refresh with the GPU over its budget: give
      up the step rate, though the average frame is under `SLOW_MS`.

      The average cannot see this. Poster, 1969 at sixty steps on the owner's
      Mac (Metal, 3 × 180 s) drew about one frame in five at 33 ms and the
      rest at 17: the average sat at 22 ms, either side of the line, and each
      dip under it started the second and a half over, so it held there for
      8.5 to 16.8 s, every long frame followed by one that took two steps to
      catch up, 82 to 192 of them a climb. The share of frames missing a
      refresh is steadier than the average, and the GPU's cost says what the
      misses are from: the step rate's own work, which halving it takes away
      and nothing visible goes with. A miss with the GPU under its budget is
      something else (a collection pause, another tab), and giving up the
      rate would not buy it back.

      Only the rate: at thirty steps a missed refresh holds the plate a frame
      and takes no second step, and the rungs, which cost a picture, keep the
      average's line. Once begun, the verdict holds until the share falls to
      half the line, so a run of on-time frames does not start the second and
      a half over (at one miss in eight the share wanders either side of the
      line as the average did of its own). And it is judged ahead of the
      average's verdict, which would take the rate first too: at one miss in
      three the average goes over its line and back, and two clocks each
      started over by the other never reach a second and a half.
    */
    /*
      Above sixty the GPU's budget does not come into it, and neither does
      the second and a half: 120 steps a second is spent only on a plate
      drawing every refresh, a missed refresh there is a held image and two
      steps every time (no frame is empty to carry one into), and sixty has
      the same picture at half the work, so the share over its line is
      enough (46e-4). The check-skeptic's load of one miss in eight at 4.9 ms
      a frame let go at 1.7 s with 23 steps drawn two to a frame while the
      verdict waited; the share crosses its line in about a fifth of that.
    */
    /*
      And at the floor of thirty, the next rung down (PLAN 47p-7c-2f).

      This rule used to stop at thirty, leaving the rungs to the average's
      line, on the reasoning above that a missed refresh there only holds the
      plate a frame. On the owner's Air it is worse than that, and the
      average never sees it. Classic at 384² and thirty steps asks the GPU
      for a 15 ms step every other frame and about 10 ms of drawing every
      frame: 17.6 ms a refresh of 16.7, the whole GPU 93–97% busy (`ioreg`,
      eight runs of `npm run framecost`, 12-06). Over the GPU's rate, the
      frames queue four to six deep (each one done 50–97 ms after it was
      submitted) and Chromium drops 600 to 1160 refreshes a minute. Each
      dropped refresh adds one interval, so with one refresh in six or eight
      dropped the average wanders either side of `SLOW_MS`, and each dip
      under it starts its second and a half over: replayed (`npm run rungs`),
      the old rule let go of 384² after 9 to 118 s at one in six and never
      at one in eight, 400 dropped refreshes a minute all the while. (The
      eight runs above were pinned to 384², which is how they could read it
      at all.) And it sits on a knife's
      edge: when nothing else on the machine wants the GPU it just fits and
      drops none, and a CPU job heating the fanless Air (the reelreader
      runners, an ffmpeg, a backup) tips it over. That is the run that
      flipped between none and six hundred whatever was set (Beat Squeeze
      was blamed twice and cleared by alternated runs, 47p-7c-2f).

      The share of missed refreshes with the GPU over its budget is the
      reading that does see it (not the share of missed steps, which at
      thirty a missed refresh does not make: `refreshMissShare`), and at the floor the only thing left to give is the picture, so
      it gives the next rung, as the average's verdict would. Not on a share
      alone: under the budget a miss is a collection pause or another tab,
      which a smaller grid does not buy back (the control in `npm run
      rungs`). The rung's retry clock and the climb's prediction then keep it
      from coming straight back to a grid that cannot hold its refreshes.
    */
    /*
      And a GPU running behind its submits (PLAN 47p-7c-2n, `LAG_BEHIND`) is
      the same verdict, on the GPU's own word, whether or not a step or a
      refresh is counted missed.

      Neither share above saw Lava Lamp on the owner's 120 Hz screen. Its
      steps landed on time (sixty a second, seven late in thirty seconds), so
      `missShare` never moved; the refreshes it missed were one in three, so
      the cadence stopped believing the screen and `refreshMissShare` was not
      followed; and its average frame, 8 to 16 ms, sat under `SLOW_MS`. What
      the audience got was every image shown 47 ms after it was asked for and
      held one or two refreshes at random, the GPU 94% busy. The lag says it
      directly: frames done five refreshes after their submit are frames
      queued behind each other, and only less work a second drains the queue.
      It gives up what the shares give up, in their order: the step rate where
      half would not cap the carries, else the grid, and at the floor the next
      rung.
    */
    /*
      A rung above the one the plate opened on, settled well over the budget
      (PLAN 47p-7c-2r, `LEAVE_OVER`): back to the rung it climbed from, the
      grid and not the step rate. The climb was a bet on room, priced by the
      cells or tried untried (`EXPLORE_UNDER`), and the rung below is the
      one this machine was holding when it was made. Without this, a grid
      that costs more than it was priced but misses no refresh yet sits on
      the GPU's edge, and on the first miss the rules below give up the step
      rate, half the motion, to keep a picture that was never earned: the
      Clock at 1024² on the owner's new Mac, 6.1 ms a frame of 4.48, missed
      854 refreshes a minute recording. Held a second and a half, as the
      other verdicts are, so one collection pause in the JavaScript (a 30 ms
      frame is 3 ms on the average) does not undo a climb. Its measured step
      (`stepAt`) then prices it over the budget, so it is not tried again
      while the plate is the same plate.
    */
    const work = this.workNow();
    if (this.index < this.start && work > LEAVE_OVER * WORK_BUDGET_MS) {
      this.overSince ??= now;
      if (now - this.overSince >= DOWN_AFTER_S) {
        this.counted('rung', this.index, now, held);
        this.leaving(this.index + 1, work);
        this.index += 1;
        return this.moved(now, 'over');
      }
    } else {
      this.overSince = null;
    }

    const behind = this.emaLag - this.lagOutside > LAG_BEHIND * this.screenMs();
    const floor = this.steps >= STEP_RATES.length - 1;
    const share = floor ? this.refreshMissShare : this.missShare;
    const line = floor ? FLOOR_MISS_SHARE : MISS_SHARE;
    const missing = behind || (this.droppingSince === null ? share > line : share > line / 2);
    if (missing && (behind || work > WORK_BUDGET_MS || this.steps < SIXTY) && (!floor || this.index < this.rungs.length - 1)) {
      this.fastSince = null;
      this.slowSince ??= now;
      this.droppingSince ??= now;
      if (now - this.droppingSince >= DOWN_AFTER_S || this.steps < SIXTY) {
        // Half the rate would cap the carries (PLAN 53-2): a smaller grid goes instead, where there is one to give.
        // At the floor there is no half rate: the next rung, whatever it gives up.
        // Above the rung it opened on, the rung it climbed from (PLAN 47p-7c-2r): the owner's new Mac, Chemical Clock recording,
        // tried 1024² and fell behind, gave up sixty steps for it here, and held 1024² at thirty for 33 s, 143 refreshes a minute missed.
        // Only on the GPU's own word that it is behind (`LAG_BEHIND`): a tab that takes the machine for a while misses refreshes
        // too, and there the rate is still the free thing to give (rungs.mjs, "a busy tab"). And not at 120 steps: sixty is the same picture.
        const climbed = behind && this.index < this.start && this.steps >= SIXTY;
        const grid = floor || climbed ? this.index + 1 : this.carries.fits(this.rung.grid, STEP_RATES[this.steps + 1]) ? -1 : this.smallerGrid();
        // On the lag alone, the move is a test the settled lag judges (`LAG_FOLLOWS`); a climb's way back is not, it was never earned.
        const onLag = behind && !climbed;
        if (grid > 0) {
          if (onLag) this.testLag(now, work, 'rung', this.index);
          this.counted('rung', this.index, now, held);
          if (climbed) this.leaving(grid, work);
          this.index = grid;
          if (grid > this.start) this.everSteppedDown = true;
          return this.moved(now, floor || climbed ? 'dropping' : 'carry');
        }
        if (onLag) this.testLag(now, work, 'steps', this.steps);
        this.counted('steps', this.steps, now, held);
        this.steps += 1;
        return this.moved(now, 'dropping');
      }
      return false;
    }
    this.droppingSince = null;

    if (this.emaFrame > SLOW_MS) {
      this.fastSince = null;
      this.slowSince ??= now;
      /*
        The step rate first, because it is the only thing here that is free.

        A rung gives up resolution and a post level gives up an effect; both
        are visible, and both are permanent until the machine gets faster.
        Halving the step rate gives up nothing — the liquid travels the same
        distance in the same second, in steps twice as long — so it is tried
        before anything that costs a picture.

        It does not always help. A frame held up by a fill-bound post pass is
        not held up by the solver, and lowering the rate will not move it, so
        the governor spends one settling period finding that out before it
        reaches for the post level below. That is the right way round: two and
        a half seconds is cheap next to switching off an effect that was
        never the problem.
      */
      // Not where half the rate would cap the carries (PLAN 53-2): it is not free there; the rung below is.
      if (now - this.slowSince >= DOWN_AFTER_S && this.steps < STEP_RATES.length - 1 && this.carries.fits(this.rung.grid, STEP_RATES[this.steps + 1])) {
        this.counted('steps', this.steps, now, held);
        this.steps += 1;
        return this.moved(now, 'slow');
      }
      // Then the post chain's level, while a heavy pass is on: the rungs
      // shrink the solver, and those passes are fill-bound.
      if (now - this.slowSince >= DOWN_AFTER_S && this.heavyPost && this.post < 2) {
        this.counted('post', this.post, now, held);
        this.post = (this.post + 1) as PostLevel;
        return this.moved(now, 'slow');
      }
      if (now - this.slowSince >= DOWN_AFTER_S && this.index < this.rungs.length - 1) {
        this.counted('rung', this.index, now, held);
        this.index += 1;
        this.everSteppedDown = true;
        return this.moved(now, 'slow');
      }
      return false;
    }
    this.slowSince = null;


    // And no climb while the GPU finishes frames more than a refresh and a half after their submit (`LAG_CLIMB`).
    const budget = WORK_BUDGET_MS;
    // Below sixty the rate above may be the cheaper (53-2b).
    const fasterWork = this.steps > SIXTY ? this.workAt(this.rung, STEP_RATES[this.steps - 1]) : 0;
    const calm = fasterWork && this.post === 0 ? Math.min(work, fasterWork) : work;
    if (this.emaFrame < FAST_MS && calm < budget && !(this.emaLag - this.lagOutside > LAG_CLIMB * this.screenMs())) {
      this.fastSince ??= now;
      if (now - this.fastSince >= UP_AFTER_S) {
        // Up in the reverse order of down: the rungs the solver lost below
        // where it started, then the effects, then any rung above the start.
        //
        // Each climb is judged on what it would cost, where the engine says
        // what a step and the drawing cost (`workAt`): a state that would be
        // over the budget is not tried at all, where it used to be tried and
        // found slow a second and a half later, with every slow frame of that
        // a stutter (PLAN.md 14aa-3).
        const above = this.index - 1;
        const failedAt = this.failed.get(above);
        // And never to a grid where the carries' peak would cap them (PLAN 53-2).
        // Or, a grid never measured, while this one leaves room well to spare and its cells do not price it far over (PLAN 47p-7c-2r, `EXPLORE_UNDER`).
        const price = above >= 0 ? this.workAt(this.rungs[above], this.stepRate) : Infinity;
        // The room is this rung's own price, the step and the drawing read as `priceOf` reads them (PLAN 53-5b-3): not the average
        // frame, which at sixty steps on a 120 Hz screen swings ±0.3 ms between frames with a step and frames without, and not the
        // average work either, which at thirty on a 60 Hz screen is half a step under the frame that has to reach its refresh.
        const here = work;
        // The one rung above the opening one is priced by its cells for this, measured or not, so a reading taken in a transient
        // (the recorder's start) does not shut it for the session: its retry clock, doubling, is what holds it off (`EXPLORE_UNDER`).
        const byCells = above >= 0 && this.emaStep > 0
          ? this.priceOf(this.emaDraw * (this.rungs[above].dpr / this.costRung.dpr) ** 2, this.emaStep * (this.rungs[above].grid / this.costRung.grid) ** 2, this.stepRate)
          : price;
        // Or the same grid at more pixels, never drawn on by this look (PLAN 47p-7c-2w-e, `drawAt`).
        const newGrid = above >= 0 && this.rungs[above].grid !== this.costRung.grid
          && (!this.stepAt.has(this.rungs[above].grid) || (this.leftAt.get(this.rungs[above].grid) ?? 0) > SUSPECT_OVER);
        // Only where each drawing is an image (`oneDrawAnImage`): drawn faster than its steps, a plate pays its pixels on every
        // refresh and the average's line (`lineAt`) is what prices them, which `LEAVE_OVER` was never fitted to.
        const newPixels = above >= 0 && this.rungs[above].grid === this.costRung.grid && this.rungs[above].dpr > this.costRung.dpr
          && (!this.drawAt.has(rungKey(this.rungs[above])) || (this.pixelsLeftAt.get(rungKey(this.rungs[above])) ?? 0) > SUSPECT_OVER)
          && this.oneDrawAnImage();
        const untried = above >= 0 && above === this.start - 1 && (newGrid || newPixels)
          && here < EXPLORE_UNDER * budget && byCells < EXPLORE_OVER * budget;
        // A grid previously left (`failedAt` this session, or `leftAt` kept across sessions, PLAN 47p-7c-2s)
        // is retaken only well under budget (`RETAKE`), unless `untried` says its reading was a transient.
        const left = failedAt !== undefined || (above >= 0 && this.leftAt.has(this.rungs[above].grid));
        const rungFree = above >= 0 && (failedAt === undefined || now - failedAt >= this.retryAfter('rung', above))
          && (price < (left ? RETAKE : 1) * budget || untried) && this.carries.fits(this.rungs[above].grid, this.stepRate);
        if (rungFree && this.index > this.start) {
          this.index = above;
          return this.moved(now, 'fast', price);
        }
        const better = this.post - 1;
        const postFailedAt = this.postFailed.get(better);
        if (this.heavyPost && better >= 0 && (postFailedAt === undefined || now - postFailedAt >= this.retryAfter('post', better))) {
          this.post = better as PostLevel;
          return this.moved(now, 'fast');
        }
        /*
          And the step rate last, for the same reason it went first: going
          back to sixty spends the headroom and buys nothing anyone can see.

          "Last" cannot be left to the retry clocks, which was the first
          attempt at this and is wrong in a way that looks right. The rate is
          given up first, so its ninety seconds expire first, so it is the
          first thing eligible to come back — the intended order, inverted by
          the very fact that it was intended. `npm run rungs` caught it.

          So the condition is stated rather than timed: the rate returns only
          when nothing visible is still given up — every rung back to where
          this machine started, and no effect still switched off. The clock
          stays as well, to keep it from hunting on a machine that is sitting
          right on the line.
        */
        const faster = this.steps - 1;
        const stepsFailedAt = this.stepsFailed.get(faster);
        const rungWaiting = failedAt !== undefined && Number.isFinite(failedAt) && now - failedAt < this.retryAfter('rung', above);
        const pictureWhole = this.index <= this.start && !rungWaiting && this.post === 0;
        if (faster >= SIXTY && pictureWhole && (stepsFailedAt === undefined || now - stepsFailedAt >= this.retryAfter('steps', faster))
          && fasterWork < budget) {
          this.steps = faster;
          return this.moved(now, 'fast', fasterWork);
        }
        if (rungFree) {
          this.index = above;
          return this.moved(now, 'fast', price);
        }
        /*
          And above sixty, after everything else (46e-4): only a whole picture,
          with no rung left that fits, on a plate drawing every refresh of a
          120 Hz screen, and only if a frame of one step and the drawing fits
          that refresh's budget. A grid is a picture; 120 steps is the same
          picture moving more often, so it never takes the room a rung could
          have had.
        */
        const fastWork = this.steps === SIXTY ? this.workAt(this.rung, STEP_RATES[0]) : 0;
        const fastFailedAt = this.stepsFailed.get(0);
        if (this.steps === SIXTY && pictureWhole && this.fastScreen()
          && (fastFailedAt === undefined || now - fastFailedAt >= this.retryAfter('steps', 0))
          && fastWork < budget) {
          this.steps = 0;
          return this.moved(now, 'fast', fastWork);
        }
        this.fastSince = now;   // nothing to climb to; keep the clock fresh
        // Why not, for the debug page (`trail`): on the 120 Hz Mac the plate sat at its opening rung with every frame on time, and nothing said which gate held it.
        if (above >= 0) this.climbNote = `${now.toFixed(1)}s held ${this.rung.grid}²: ${this.rungs[above].grid}² would cost ${price.toFixed(2)} of ${budget.toFixed(2)} ms (${this.stepAt.has(this.rungs[above].grid) ? 'measured' : 'by its cells'}), carries ${this.carries.fits(this.rungs[above].grid, this.stepRate) ? 'fit' : 'would cap'}, ${failedAt === undefined ? 'never failed' : `failed ${(now - failedAt).toFixed(0)} s ago`}; step ${this.emaStep.toFixed(2)} draw ${this.emaDraw.toFixed(2)} work ${this.emaWork.toFixed(2)} ms, priced ${work.toFixed(2)}`;
      }
      return false;
    }
    if (this.emaFrame > HOLD_MS || calm >= budget || this.emaLag - this.lagOutside > LAG_CLIMB * this.screenMs()) this.fastSince = null;
    return false;
  }

  /**
   * Whether the plate is drawing every refresh of a screen that refreshes 120
   * (or 240) times a second, from the intervals it has been fed: the only
   * place 120 steps a second is one step an image (46e-4).
   */
  private fastScreen(): boolean {
    const r = this.cadence.refreshS;
    if (!(r > 0)) return false;
    const n = Math.round(1 / (r * STEP_RATES[0]));
    return n >= 1 && Math.abs(r - 1 / (n * STEP_RATES[0])) <= FAST_SLACK_S;
  }

  /**
   * What a state costs against `WORK_BUDGET_MS`, from what a step and the
   * drawing cost in it (ms): the larger of its stepping frame, the drawing
   * and the most steps one frame takes, `ceil(rate × refresh)`, and its
   * average, the drawing and `rate × refresh` steps, over the refresh's
   * line (`lineAt`) in the 11 ms's units (PLAN 53-5b-3; why both, at
   * `SIXTY_HZ_MS`).
   *
   * On a 60 Hz screen at sixty the two are the same frame. At thirty there
   * the stepping frame is the larger: the Air's Chemical Clock at 384², a
   * 4.2 ms drawing and a 9 to 12 ms step, priced 13 to 16 against 11, where
   * its average priced 8.7 to 10.2 and let it in. On a 120 Hz screen at
   * sixty the average is the larger: its line is 4.5 ms of the 8.3, which
   * Lava's 1024² (6.4 by its cells) is over and the Clock's (4.3) is not.
   *
   * The refresh is the screen's (`screenMs`), not the average frame, as the
   * budget's was since 47p-7c-2n: a plate missing refreshes at random has
   * frames that stretch, and a price over the stretched frame lets the
   * overload in (Poster on 120 Hz judged a 60 Hz one, `npm run rungs`, 46e).
   * Until the refresh is judged it is a 60 Hz one.
   */
  private priceOf(draw: number, step: number, rate: number): number {
    const refresh = this.screenMs();
    const share = rate * refresh * 0.001;
    const most = Math.max(1, Math.ceil(share - STEP_SLACK));
    return Math.max(draw + step * most, (draw + step * share) * WORK_BUDGET_MS / lineAt(refresh));
  }

  /**
   * This state's own price (`priceOf`), from the step and the drawing as
   * they stand, and never under the average work carried to a 60 Hz frame:
   * an engine that times no step (WebGL, where it is the JavaScript's time)
   * is priced on that alone, as it was. `own` false: the average alone.
   */
  private workNow(own = true): number {
    const average = this.emaWork * WORK_BUDGET_MS / lineAt(this.screenMs());
    return own && this.emaStep > 0 ? Math.max(average, this.priceOf(this.emaDraw, this.emaStep, this.stepRate)) : average;
  }

  /**
   * Whether the plate draws once an image: its frames come as often as its
   * steps, within a twentieth (a 60 Hz screen at sixty, or a 120 Hz one
   * through the image gate, lib/drawGate.ts, which the governor hears as
   * frames of 16.6 ms), once the refresh has been judged: before that
   * `screenMs` says 60 Hz on any screen. PLAN 47p-7c-2w-e, `drawAt`. And at sixty steps or
   * fewer: 120 on a 120 Hz screen is taken only once no rung fits (46e-4),
   * and a try from there gives up the rate it then misses at, steps skipped.
   */
  private oneDrawAnImage(): boolean {
    return this.screenS > 0 && this.steps >= SIXTY && Math.abs(this.screenMs() * this.stepRate * 0.001 - 1) <= 0.05;
  }

  /**
   * A climbed rung left for rung `to`, `work` over the budget: its grid
   * counted left (`leftAt`), or where only pixels go, the pixels
   * (`pixelsLeftAt`, PLAN 47p-7c-2w-e): the grid held.
   */
  private leaving(to: number, work: number): void {
    if (this.rungs[to]?.grid === this.rung.grid) this.pixelsLeftAt.set(rungKey(this.rung), work / WORK_BUDGET_MS);
    else this.leftAt.set(this.rung.grid, work / WORK_BUDGET_MS);
  }

  /** The plate's screen refresh in ms (`screenS`), a 60 Hz one until it is judged. */
  private screenMs(): number {
    return this.screenS > 0 ? this.screenS * 1000 : 1000 / STEP_RATES[SIXTY];
  }

  /**
   * The rung could not be built at all: the solver's textures would not
   * allocate, which on a laptop mid-set is the GPU out of memory, not a GPU
   * that cannot run the show. Step down and never climb back to it this
   * session — a rung that failed to exist once will fail again, and each
   * attempt costs the plate. False at the bottom rung: nothing smaller left.
   */
  failRung(now: number): boolean {
    if (this.index >= this.rungs.length - 1) return false;
    this.failed.set(this.index, Number.POSITIVE_INFINITY);
    this.index += 1;
    this.everSteppedDown = true;
    return this.moved(now, 'memory');
  }

  /**
   * What a frame would cost the GPU on `rung` at `rate` steps a second, from
   * what a step and the drawing cost on this one (ms).
   *
   * Priced as `priceOf` prices it (PLAN 53-5b-3): the frame with the most
   * steps in it and the average, whichever is the larger against the line.
   * The steps a frame takes on average are the rate times the frame
   * interval: half a step at thirty a second on a 60 Hz display, one at
   * sixty; the frame with a step in it takes a whole one whatever the
   * average. A step's cost grows with the grid's cells and the drawing's
   * with the pixels.
   *
   * The cells are a floor, not an estimate. The solver's passes are each one
   * thread a cell, multigrid included, so its arithmetic is the cells; but
   * Poster's step went 8.2 → 25.1 ms from 512² to 768² on the owner's Mac,
   * 3.1 times for 2.25 times the cells, the larger grid's textures no longer
   * fitting where the smaller one's did. So a climb this predicts as over
   * budget is surely over, and one it passes can still be slow: that is what
   * the missed-refresh rule above catches, a second and a half later, as
   * before. Learning the ratio the machine shows is PLAN.md 14aa-4.
   *
   * Never less than the frame costs now, which also covers an engine that
   * gives no split (WebGL: there it is the JavaScript time, as it was).
   *
   * The frame is the screen's refresh (`screenMs`), and not the average
   * frame (53-5b-2). With the average, a plate
   * on a 120 Hz screen drawing at sixty with one refresh in eight missed
   * (Poster, 512²: 4.0 ms of drawing, an 8.2 ms step, `npm run rungs`'s 46e
   * replay) averages frames well short of 16.7 ms; the cadence judges that
   * screen a 60 Hz one, so the budget is a 60 Hz frame's, and sixty steps
   * were priced between 9 and 11 ms when on that frame they cost 12.2. Under 9
   * that never mattered; under 11 Poster climbed to sixty and fell back four
   * seconds later, steps skipped each time (`npm run rungs`, 46e).
   */
  private workAt(rung: QualityRung, rate: number): number {
    if (!(this.emaStep > 0)) return this.workNow();
    // From the rung the two were measured on, which is this one once a frame
    // with timings has landed since the last move, and the last one until then.
    // A grid measured once settled is priced at what it cost (PLAN 47p-7c-2r, `stepAt`); the cells are the guess for one never run.
    const from = this.costRung;
    const step = rung.grid === from.grid ? this.emaStep : this.stepAt.get(rung.grid) ?? this.emaStep * (rung.grid / from.grid) ** 2;
    // A rung drawn on is priced at its drawing (`drawAt`, PLAN 47p-7c-2w-e); one never drawn on by its pixels, a ceiling.
    const same = rung.grid === from.grid && rung.dpr === from.dpr;
    const draw = same ? this.emaDraw : this.drawAt.get(rungKey(rung)) ?? this.emaDraw * (rung.dpr / from.dpr) ** 2;
    // At `rate` a step costs `k` of this rate's (stepRates.ts); under one, today's own price is no floor.
    const k = this.rates.over(this.stepRate, rate);
    return Math.max(this.workNow(k >= 1), this.priceOf(draw, step * k, rate));
  }

  /** Fold one frame's step and drawing costs in, first carried over to the rung it is now on. */
  private costs(gpuMs: number, stepMs: number, steps: number): void {
    if (!(stepMs > 0)) return;
    const cur = this.rung;
    if (cur !== this.costRung) {
      // Carried over at what the new grid was measured to cost, where it has been, else by its cells.
      this.emaStep = cur.grid === this.costRung.grid ? this.emaStep : this.stepAt.get(cur.grid) ?? this.emaStep * (cur.grid / this.costRung.grid) ** 2;
      this.emaDraw = this.drawAt.get(rungKey(cur)) ?? this.emaDraw * (cur.dpr / this.costRung.dpr) ** 2;
      this.costRung = cur;
    }
    const draw = Math.max(0, gpuMs - stepMs * steps);
    if (this.emaStep === 0) {
      this.emaStep = stepMs;
      this.emaDraw = draw;
      return;
    }
    this.emaStep += (stepMs - this.emaStep) * 0.1;
    this.emaDraw += (draw - this.emaDraw) * 0.1;
  }

  /** Snapshot of the per-grid step measurements kept by this governor (PLAN 47p-7c-2s). */
  memo(): StepMemo {
    const stepAt: Record<number, number> = {};
    const leftAt: Record<number, number> = {};
    for (const [g, ms] of this.stepAt) if (Number.isFinite(ms) && ms > 0) stepAt[g] = ms;
    for (const [g, ratio] of this.leftAt) if (Number.isFinite(ratio) && ratio > 0) leftAt[g] = ratio;
    return this.held ? { stepAt, leftAt, held: { ...this.held } } : { stepAt, leftAt };
  }

  /** Replace per-grid measurements from a persisted memo for this GPU, look and solver build (PLAN 47p-7c-2s). */
  loadMemo(memo: StepMemo | null | undefined): void {
    this.stepAt.clear();
    this.leftAt.clear();
    this.drawAt.clear();
    this.pixelsLeftAt.clear();
    this.driftSince = null;
    this.held = null;
    if (!memo) return;
    for (const [k, v] of Object.entries(memo.stepAt ?? {})) {
      const g = Number(k);
      if (Number.isFinite(g) && g > 0 && typeof v === 'number' && Number.isFinite(v) && v > 0) this.stepAt.set(g, v);
    }
    for (const [k, v] of Object.entries(memo.leftAt ?? {})) {
      const g = Number(k);
      if (Number.isFinite(g) && g > 0 && typeof v === 'number' && Number.isFinite(v) && v > 0) this.leftAt.set(g, v);
    }
    const h = memo.held;
    if (h && typeof h.grid === 'number' && typeof h.dpr === 'number' && h.grid > 0 && h.dpr > 0 && Number.isFinite(h.grid) && Number.isFinite(h.dpr)) {
      this.held = { grid: h.grid, dpr: h.dpr };
    }
  }

  /**
   * Open on the rung this GPU and look last held (`StepMemo.held`, PLAN
   * 47p-7c-2s, 47p-7c-2x), in place of the ladder's opening rung, above or
   * below it. True when it moved.
   *
   * What was wrong: the steps of every grid were kept across launches, but a
   * launch still opened on the ladder's start (512² on a laptop). Above it,
   * Chemical Clock on the Air spent its first ten seconds climbing to 768²
   * every time. Below it, `openOnHeld` originally searched only
   * `i < this.start`, so on the 2026-12-18 Air reading (47p-7c-2x) a second
   * launch whose memo held 384² (Chemical Clock) or 256² (Lava Lamp) still
   * opened at 512² and spent eight seconds walking 512 → 384 → 256 (200/229
   * samples over 11 ms, worst 102 ms for Clock; 93/232, worst 182 ms for Lava
   * Lamp). A climb or step-down is how a governor learns what it does not
   * know; at launch, on a GPU and look it has watched for half a minute or
   * more on this solver build, it knows.
   *
   * Why the held rung and not the measured steps priced against the budget:
   * a price needs the drawing's cost, the step rate and the screen's
   * refresh, none of which a launch has measured yet (`drawAt` is this
   * look's only and not kept), and a price wrong by a tenth opens on a grid
   * one rung off. The held rung is the verdict all of those reached together
   * on this machine. A wrong one corrects itself either way: above start,
   * `LEAVE_OVER` and the slow/lag verdicts take it back within `DOWN_AFTER_S`
   * of the settling and count it in `leftAt`; below start, a faster launch
   * trips `MEMO_DRIFT` and climbs back to `start` once it clears.
   *
   * What it leaves alone: `start` stays the ladder's, so renders
   * (`openingRung`), ambient mode (which never sits above the opening rung)
   * and "stepped down" keep their meaning; a pinned or ambient governor, one
   * that has already moved, a rung that could not be built (`failRung`), and
   * a held rung equal to `start` are not opened on. An exact rung, grid and
   * pixels: the same grid at other pixels is another rung, priced by
   * `drawAt`, which a launch has not measured.
   */
  openOnHeld(): boolean {
    if (this.pinned || this.ambient) return false;
    // A look that replaces the launch's first one within the window (the
    // engine's `LOOK_AT_LAUNCH_S`) re-opens. When the first look's held rung
    // was opened on and nothing has moved since, that opening was its memo's,
    // not this plate's verdict: undo it, so a look never held opens at the
    // ladder's start rather than on the last look's grid (a review found a
    // held 768² carried to a look this GPU had never played).
    const undo = this.openedOnHeld && this.index !== this.start;
    if (this.index !== this.start && !undo) return false;
    const was = this.index;
    this.index = this.start;
    this.openedOnHeld = false;
    if (this.held) {
      const { grid, dpr } = this.held;
      for (let i = 0; i < this.rungs.length; i++) {
        if (i === this.start) continue;
        const r = this.rungs[i];
        if (r.grid !== grid || r.dpr !== dpr) continue;
        if (this.failed.get(i) === Number.POSITIVE_INFINITY) break;
        this.index = i;
        this.openedOnHeld = true;
        break;
      }
    }
    this.costRung = this.rung;
    return this.index !== was;
  }

  /** Pause `MEMO_DRIFT` while a look crossfade is blending two looks so the outgoing look does not wipe the incoming look's memo. */
  setHandover(on: boolean): void {
    this.handover = on;
    if (on) this.driftSince = null;
  }

  private emitMemo(): void {
    this.onMemo?.(this.memo());
  }

  /** Keep the rung the plate has held `HELD_AFTER_S` (`StepMemo.held`), told only when it changes. */
  private keepHeld(): void {
    // Ambient holds the opening rung by rule, not because the GPU found it: no verdict on the next launch.
    if (this.handover || this.pinned || this.ambient) return;
    const r = this.rung;
    if (this.held && this.held.grid === r.grid && this.held.dpr === r.dpr) return;
    this.held = { grid: r.grid, dpr: r.dpr };
    this.emitMemo();
  }

  /**
   * Keep the step of the grid the plate has settled on (`stepAt`, PLAN
   * 47p-7c-2r). Kept once a visit, when the settling ends, and again as it
   * leaves (`moved`), and not every frame: a value that followed the step
   * frame by frame could never be seen to change. Measured against it, a
   * step that has stayed more than `MEMO_DRIFT` away for `MEMO_DRIFT_S` is a
   * different plate, and every grid's measurement goes with the one that
   * changed. Leaving, the step is kept as it stands, with no verdict on it.
   */
  private remember(now: number, leaving = false): void {
    // `costRung` is the rung the step was last measured on: the one being left, in `moved`, its index already changed.
    if (!(this.emaStep > 0) || (!leaving && (this.handover || this.costRung !== this.rung))) return;
    const grid = this.costRung.grid;
    if (leaving) { this.stepAt.set(grid, this.emaStep); this.drawAt.set(rungKey(this.costRung), this.emaDraw); this.emitMemo(); return; }
    if (!this.drawAt.has(rungKey(this.costRung))) this.drawAt.set(rungKey(this.costRung), this.emaDraw);
    // A rate change is not a different plate (stepRates.ts).
    this.rates.settle(this.stepAt, this.stepRate, grid, this.emaStep);
    const kept = this.stepAt.get(grid);
    if (kept === undefined) { this.stepAt.set(grid, this.emaStep); this.emitMemo(); return; }
    if (Math.abs(this.emaStep / kept - 1) <= MEMO_DRIFT) { this.driftSince = null; return; }
    this.driftSince ??= now;
    if (now - this.driftSince < MEMO_DRIFT_S) return;
    this.stepAt.clear();
    this.leftAt.clear();
    this.drawAt.clear();
    this.pixelsLeftAt.clear();
    this.held = null;
    this.stepAt.set(grid, this.emaStep);
    this.drawAt.set(rungKey(this.costRung), this.emaDraw);
    this.driftSince = null;
    this.emitMemo();
  }

  /** The first rung below of a smaller grid, or -1 (PLAN 53-2): one that only drops pixels leaves the carries where they were. */
  private smallerGrid(): number {
    for (let i = this.index + 1; i < this.rungs.length; i++) if (this.rungs[i].grid < this.rung.grid) return i;
    return -1;
  }

  /** Before a move made on the lag alone: what the row is betting on, and what this move overwrites, so `lagWasOutside` can take it back. */
  private testLag(now: number, work: number, which: 'rung' | 'steps', at: number): void {
    const map = which === 'rung' ? this.failed : this.stepsFailed;
    if (this.lagTest !== null && now - this.lagTest.judgedAt > SETTLE_S) this.lagTest = null;
    this.lagTest ??= {
      lag: this.emaLag - this.lagOutside, work, index: this.index, steps: this.steps, stepped: this.everSteppedDown, judgedAt: now, undo: [],
    };
    this.lagTest.undo.push({ which, at, failed: map.get(at), count: this.failCounts[which].get(at) });
    this.lagPending = true;
  }

  /**
   * The settled lag after a move made on it (`LAG_FOLLOWS`): where the work
   * fell and the lag did not fall with it, down to the bottom of the ladder,
   * the lag is not the plate's. The moves are taken back, their failures and counts
   * with them, and the lag they left is the floor the verdicts judge above
   * from now on. A row whose lag fell, or whose work did not (it answers
   * nothing), ends, and its moves stand.
   */
  private lagWasOutside(now: number): boolean {
    this.lagPending = false;
    const t = this.lagTest!;
    t.judgedAt = now;
    const lagFell = 1 - (this.emaLag - this.lagOutside) / t.lag;
    const workFell = 1 - this.workNow() / t.work;
    const nothing = t.lag > 0 && t.work > 0 && workFell > 0.1 && lagFell < LAG_FOLLOWS * workFell;
    if (!nothing) this.lagTest = null;
    if (!nothing || this.index < this.rungs.length - 1) return false;
    this.lagTest = null;
    this.lagOutside = Math.max(this.lagOutside, this.emaLag);
    for (const u of t.undo.reverse()) {
      const map = u.which === 'rung' ? this.failed : this.stepsFailed;
      if (u.failed === undefined) map.delete(u.at); else map.set(u.at, u.failed);
      if (u.count === undefined) this.failCounts[u.which].delete(u.at); else this.failCounts[u.which].set(u.at, u.count);
    }
    this.index = t.index;
    this.steps = t.steps;
    this.everSteppedDown = t.stepped;
    return this.moved(now, 'outside');
  }

  /** A failure of `which` at `at`, stamped, and counted toward its doubling unless a tool was held. */
  private counted(which: 'rung' | 'post' | 'steps', at: number, now: number, held: boolean): void {
    (which === 'rung' ? this.failed : which === 'post' ? this.postFailed : this.stepsFailed).set(at, held ? now - (RETRY_AFTER_S - HELD_RETRY_AFTER_S) : now);
    if (held) return;
    const m = this.failCounts[which];
    m.set(at, (m.get(at) ?? 0) + 1);
  }

  /** How long `which` at `at` waits after its last failure before it is offered again (seconds). */
  retryAfter(which: 'rung' | 'post' | 'steps', at: number): number {
    const n = this.failCounts[which].get(at) ?? 0;
    return RETRY_AFTER_S * 2 ** Math.min(RETRY_DOUBLINGS, Math.max(0, n - 1));
  }

  /** What it holds now has held: its counts, and those of everything easier, start again. */
  private forgive(): void {
    for (const [which, at] of [['rung', this.index], ['post', this.post], ['steps', this.steps]] as const) {
      const m = this.failCounts[which];
      for (const k of m.keys()) if (k >= at) m.delete(k);
    }
  }

  private resetWindow(now: number | null): void {
    this.overSince = null;
    this.slowSince = null;
    this.droppingSince = null;
    this.fastSince = null;
    this.missShare = 0;
    this.refreshMissShare = 0;
    // The averages carry the prior rate/rung's numbers; restart them at "fine" so
    // an exit or downward move isn't judged again on stale slowness.
    this.emaFrame = 16.7;
    this.emaWork = Math.min(this.emaWork, WORK_BUDGET_MS);
    // Any queued lag drains through the settling period so old readings do not seed it.
    this.emaLag = 0;
    if (now !== null) {
      this.lastMoveAt = now;
      this.settleUntil = now + SETTLE_S;
    }
  }

  private moved(now: number, why: GovernorMove['why'], predictedMs: number | null = null): boolean {
    // What the rung it leaves cost, settled (`stepAt`): measured on it since the last move and past that move's settling.
    if (now >= this.settleUntil) this.remember(now, true);
    this.driftSince = null;
    this.openedOnHeld = false;
    // Any other move ends a row of moves made on the lag: what it changes is not the lag's test.
    if (!this.lagPending) this.lagTest = null;
    this.moveLog.push({ at: now, why, rung: this.index, stepRate: STEP_RATES[this.steps], post: this.post, workMs: this.emaWork, predictedMs });
    if (this.moveLog.length > MOVE_LOG) this.moveLog.splice(0, this.moveLog.length - MOVE_LOG);
    this.resetWindow(now);
    return true;
  }
}
