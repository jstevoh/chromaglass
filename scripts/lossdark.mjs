#!/usr/bin/env node
/**
 * After a lost device, is the dark timed right, and is the plate faded up
 * where somebody can see it? (PLAN 54r-4b)
 *
 *   npm run lossdark       (node: the engine's own clock and fade against a GPU queue made here)
 *
 * What was wrong. The liquid ring's recovery fades the plate up from black
 * over 0.6 s (PLAN 54r-4) so that it reads as the plate coming back. The fade
 * was started by the first frame *asked for* on the new device. That frame
 * waits in the GPU process on everything the device has still to compile,
 * seconds of it, and the fade's clock ran on meanwhile: by the time the first
 * frame was on the wall the fade was over, and the next one was at full. The
 * room saw black, then the whole plate in one frame. And the log's line, "a
 * new device", was written before any of that, so nothing said how long the
 * room had been dark either.
 *
 * What is held here is the engine's own code (src/engine/liquidRing.ts, whose
 * `ringFade` is the factor present.ts puts on the plate, and
 * src/engine/lossDark.ts), run against a queue of three rules: frames are
 * offered at every refresh, up to six unfinished (WebKit's own depth, as
 * `npm run ahead` measured it); the GPU does them in order, the first one
 * slowly; a frame is on the wall when it is done, at the brightness it was
 * drawn with. The old rule is run beside it as the control, and must show the
 * fault, or the queue is not the one that had it.
 *
 * What it is not: how many seconds the dark lasts. That is the machine's, and
 * `npm run crash` prints it from a real loss, cut into its parts.
 */
import { FADE_MS, HOLD_MS, makeLiquidRing, ringDrawn, ringFade, ringLost, ringReport, ringUp } from '../src/engine/liquidRing.ts';
import { darkAsked, darkDevice, darkLine } from '../src/engine/lossDark.ts';

const checks = [];
const check = (name, ok, detail = '') => { checks.push(!!ok); console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`); };
const near = (a, b) => Math.abs(a - b) < 1e-6;

const REFRESH = 1000 / 60;
const DEPTH = 6;

/** The rule before 54r-4b, for the control: the first frame that asks starts the fade. */
function oldFade() {
  let at = -1;
  return { fade: (now) => { if (at < 0) at = now; return Math.min(1, (now - at) / FADE_MS); }, done: () => {} };
}
/** The engine's: `ringFade` a frame, `ringDrawn` when the first is done (`answers`: whether the queue ever says so). */
function newFade(answers = true) {
  const ring = makeLiquidRing();
  ringLost(ring, -3000, true);
  ringUp(ring, 0);
  return { fade: (now) => ringFade(ring, now), done: (now) => { if (answers) ringDrawn(ring, now); }, ring };
}

/** The new device's first `ms`: what is on the wall and when, with a first frame that takes `first` ms and 8 ms each after it. */
function wall(rule, first, ms = first + 2500) {
  const queue = [], shown = [];
  let free = 0, told = false;
  for (let now = 0; now <= ms; now += REFRESH) {
    while (queue.length && queue[0].done <= now) {
      const f = queue.shift();
      shown.push(f);
      // The word that the first frame is done comes with its finish, before the next refresh's frame is drawn.
      if (!told) { told = true; rule.done(f.done); }
    }
    if (queue.length >= DEPTH) continue;
    const level = rule.fade(now);
    free = Math.max(free, now) + (shown.length || queue.length ? 8 : first);
    queue.push({ done: free, level });
  }
  return shown;
}
/** The largest rise from one frame on the wall to the next, from the black before the first; and how long from the first frame to full. */
function rise(shown) {
  let worst = shown[0].level;
  for (let i = 1; i < shown.length; i++) worst = Math.max(worst, shown[i].level - shown[i - 1].level);
  const full = shown.find((f) => f.level >= 1);
  return { worst, toFull: full ? full.done - shown[0].done : Infinity, drops: shown.some((f, i) => i > 0 && f.level < shown[i - 1].level) };
}

// 1. The fade is on the wall, whatever the first frame costs.
for (const first of [8, 400, 2000, 15_500]) {
  const was = rise(wall(oldFade(), first)), is = rise(wall(newFade(), first));
  // Two refreshes of a 600 ms fade is 5.6 %: a frame can land up to one late.
  check(`1. a first picture that takes ${first} ms: the plate comes up over ${FADE_MS} ms on the wall`,
    is.worst <= 0.08 && is.toFull >= FADE_MS - 2 * REFRESH && is.toFull <= FADE_MS + 8 * REFRESH && !is.drops,
    `largest step ${(is.worst * 100).toFixed(0)} % of full, ${is.toFull.toFixed(0)} ms to full (the old rule: ${(was.worst * 100).toFixed(0)} %, ${was.toFull.toFixed(0)} ms)`);
  if (first >= 2000) check(`1c. the control: the old rule comes up in one step there`, was.worst > 0.8, `${(was.worst * 100).toFixed(0)} %`);
}

// 2. A queue that never says so does not leave the plate black.
{
  const shown = wall(newFade(false), 30, HOLD_MS + 3000);
  const r = rise(shown);
  const lit = shown.find((f) => f.level > 0);
  check(`2. no word from the queue: black for ${HOLD_MS} ms and no longer, then the same fade`,
    r.worst <= 0.08 && lit && lit.done >= HOLD_MS && lit.done < HOLD_MS + 100 && shown.at(-1).level === 1,
    `first light at ${lit?.done.toFixed(0)} ms, largest step ${(r.worst * 100).toFixed(0)} %, ends at ${shown.at(-1).level}`);
}

// 3. No fade where there was no loss, and none left over after one.
{
  const never = makeLiquidRing();
  const plain = [0, 100, 1e6].every((t) => ringFade(never, t) === 1) && ringDrawn(never, 5) === null;
  const { ring } = newFade();
  ringFade(ring, 10); ringDrawn(ring, 100);
  const half = ringFade(ring, 100 + FADE_MS / 2), end = ringFade(ring, 100 + FADE_MS), after = ringFade(ring, 1e6);
  check('3. a device that was never lost is never dimmed; a fade that ended stays ended', plain && near(half, 0.5) && end === 1 && after === 1 && !ringReport(ring, 1e6).fading,
    `never lost ${plain ? 1 : 'dimmed'}; half way ${half}, at its end ${end}, later ${after}`);
}

// 4. The dark is the whole of it, and its parts add up.
{
  const ring = makeLiquidRing();
  ringLost(ring, 1000, true);
  darkAsked(ring.dark, 1010);          // refused
  darkAsked(ring.dark, 2010);          // refused
  darkAsked(ring.dark, 4010);          // answered
  darkDevice(ring.dark, 4110);
  ringUp(ring, 5310);
  const during = ringReport(ring, 5400);
  const r = ringDrawn(ring, 5710);
  check('4. a loss with two refused asks: 4.71 s in all, cut where each thing was waited on',
    during.darkNow && !ringReport(ring, 5710).darkNow && r && r.ms === 4710 && r.wait === 3010 && r.device === 100 && r.pipelines === 1200 && r.frame === 400 && r.losses === 1
      && ringReport(ring, 6000).dark === r && ringDrawn(ring, 5720) === null,
    r ? darkLine(r) : 'no reading');
}

// 5. A device lost again before it drew is the same dark; a late word from it ends nothing.
{
  const ring = makeLiquidRing();
  ringLost(ring, 0, true);
  darkAsked(ring.dark, 0); darkDevice(ring.dark, 100); ringUp(ring, 1000);
  ringFade(ring, 1010);
  ringLost(ring, 1500, true);
  const late = ringDrawn(ring, 1510);
  const stillDark = ringReport(ring, 1520).darkNow;
  darkAsked(ring.dark, 2500); darkDevice(ring.dark, 2600); ringUp(ring, 3000);
  const held = ringFade(ring, 3010);
  const r = ringDrawn(ring, 3400);
  check('5. lost again before its first picture: one dark, from the first loss; the lost device\'s late word ends nothing',
    late === null && stillDark && held === 0 && r?.ms === 3400 && r.losses === 2 && r.wait + r.device + r.pipelines + r.frame === r.ms && /2 devices lost/.test(darkLine(r)),
    r ? darkLine(r) : 'no reading');
}

// 6. The next loss is its own.
{
  const { ring } = newFade();
  ringDrawn(ring, 500);
  ringLost(ring, 90_000, true);
  darkAsked(ring.dark, 90_000); darkDevice(ring.dark, 90_050); ringUp(ring, 90_100);
  const r = ringDrawn(ring, 90_300);
  check('6. a loss an hour later starts its own clock', r?.ms === 300 && r.losses === 1, r ? darkLine(r) : 'no reading');
}

const passed = checks.filter(Boolean).length;
console.log(`\n${passed} of ${checks.length} passed`);
process.exit(passed === checks.length ? 0 : 1);
