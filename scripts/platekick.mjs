#!/usr/bin/env node
/**
 * `npm run platekick`: the plate takes every kick on its next step
 * (lib/plateKick.ts, PLAN 30a-3).
 *
 * What was found: the beat clock decides a kick once a frame, and everything a
 * kick does to the plate was laid on the frame's first solver step, so a kick
 * decided on a frame that took no step was dropped. On the Mac runner 16 of 41
 * kicks pressed in the squeeze check's window at Beat Squeeze 0.8.
 *
 * The hold's own rules, on a clock this script turns (`npm run squeeze` asks the
 * same of the app on the Mac, where the plate steps): a kick on a stepless
 * frame is taken by the next frame that steps; a slow frame never drops the
 * kick it decided; a kick no step comes for in KICK_OWED_MS is let go and
 * never laid late; two kicks before a step are one lost and the later taken,
 * with the later's song time and lead. And the wiring: the step loop
 * (src/engine/frame/step.ts) holds the clock's kick with the song clock and the
 * clock's lead, asks once a frame before its loop, and every kick reaction in
 * the loop reads that answer.
 */
import { readFileSync } from 'node:fs';
import { PlateKick, KICK_OWED_MS } from '../src/lib/plateKick.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// A 120 Hz display, the plate stepping on every fourth frame (thirty a second).
{
  const k = new PlateKick();
  const frames = 4000, laid = [];
  let decided = 0;
  for (let f = 0; f < frames; f++) {
    const now = f * 1000 / 120;
    if (f % 48 === 1 + (f / 48 | 0) % 4) { k.decide(now / 1000, false, now); decided++; }   // every 0.4 s, on each of the four phases in turn
    if (k.take(f % 4 === 0, now)) laid.push(f);
  }
  check('at thirty steps on a 120 Hz screen, every kick is laid on a step', laid.length === decided && k.lost === 0 && laid.every((f) => f % 4 === 0),
    `${laid.length} laid of ${decided} decided, ${k.lost} let go`);
}
{
  const k = new PlateKick();
  k.decide(1, false, 0);
  check('a kick on a frame that steps is laid on that frame', k.take(true, 0) && k.taken === 1);
}
{
  const k = new PlateKick();
  k.decide(1, false, 0);
  check('a slow frame never drops the kick it decided', k.take(true, 5 * KICK_OWED_MS) && k.lost === 0,
    `taken after a ${5 * KICK_OWED_MS} ms frame`);
}
{
  const k = new PlateKick();
  k.decide(1, false, 0);
  const first = k.take(false, 0);
  const stalled = k.take(false, KICK_OWED_MS + 1);
  const after = k.take(true, KICK_OWED_MS + 20);
  check('a kick no step comes for in time is let go, and never laid late', !first && !stalled && !after && k.lost === 1 && k.taken === 0 && !k.owed);
}
{
  const k = new PlateKick();
  k.decide(1, false, 0);
  k.take(false, 0);
  k.decide(1.4, true, 40);
  const took = k.take(true, 40);
  check('two kicks before a step: the first let go, the later laid with its own time and lead',
    took && k.lost === 1 && k.taken === 1 && k.at === 1.4 && k.predicted === true);
}

{
  // The accent's beat: a predicted kick means the beat its lead on, a heard one the beat now.
  const k = new PlateKick();
  k.decide(10, true, 0);
  const ahead = k.meant(80);
  k.decide(10, false, 0);
  check('a predicted kick means the beat its lead ahead, a heard one the beat it was heard on',
    Math.abs(ahead - 10.08) < 1e-9 && k.meant(80) === 10 && k.meant(undefined) === 10,
    `${ahead.toFixed(3)} and ${k.meant(80).toFixed(3)} s for kicks decided at 10 s with an 80 ms lead`);
}

{
  // The stall counter the squeeze check sets the kicks let go against: a gap between stepping frames past KICK_OWED_MS.
  const over = new PlateKick(), under = new PlateKick();
  for (const t of [0, 50, 50 + KICK_OWED_MS + 1, 200]) over.take(true, t);
  for (const t of [0, 50, 50 + KICK_OWED_MS - 1, 200]) under.take(true, t);
  const quiet = new PlateKick();
  for (let t = 0; t < 1000; t += 10) quiet.take(t % 500 < 300 || t % 500 > 380, t);   // an 80 ms gap: under the line
  check('a gap between stepping frames past the kick\'s wait is one stall, and one under it is none',
    over.stalls === 1 && under.stalls === 0 && quiet.stalls === 0, `${over.stalls} at ${KICK_OWED_MS + 1} ms, ${under.stalls} at ${KICK_OWED_MS - 1} ms, ${quiet.stalls} over 80 ms gaps`);
  // And a kick let go in a stall is counted beside it.
  const k = new PlateKick();
  k.take(true, 0); k.decide(1, false, 10); k.take(false, 10); k.take(false, 10 + KICK_OWED_MS + 5); k.take(true, 10 + KICK_OWED_MS + 20);
  check('a kick let go for want of a step lies in a stall', k.lost === 1 && k.stalls === 1, `${k.lost} let go, ${k.stalls} stalls`);
}

/*
  The wiring. The step loop moved out of LiquidVisualizer.tsx into
  src/engine/frame/step.ts (PLAN 50c-7b), and the hold now lives on the beat
  clock (`BeatClock.plate`), whose show milliseconds it is stamped on, so a
  render's new clock starts a new hold. Asked of the step module's text: the
  hold is told of the clock's kick with the song clock and the clock's lead,
  asked once a frame before the loop, and every kick reaction in the loop reads
  its answer, none the frame's own kick.
*/

/*
  The glass under kicks that come closer than its own press (PLAN 19ak-38d-2).

  What was found: on GitHub's Mac (fifth shard, Classic at Audio Impact 0.55)
  the plate stepped 17 to 22 times a second on 1/30 s steps, so it ran at half
  the song's pace while the band's kicks kept the room's: a kick every 0.27 s
  of the plate's time, against a press of 0.15 s down and 0.33 s back up. Two
  to seven kicks pressed at once, and GlassPress added their dents, so the
  middle of the plate sat at the gap's floor. The music's drops then poured a
  column's worth into a gap that could not take it: the thin solve's fastest
  face read 1e29, the carries capped and clamped (carryHeard 63 → 718), the
  dye carry's floor made colour, and the plate's mean dye went from 0.84 to
  its cap of 6 in ten seconds. The music's regulator read a full plate and
  laid no more drops, so no kick found anything to release air from: "0 on
  the plate" (four probe runs, PR 1281). With the glass's press off, the
  same run kept its dye at 0.83 and 19 bubbles on the plate.

  Asked here of the module the app presses with, on a clock this script
  turns: kicks every 0.27 s of 1/30 s steps go no deeper than one kick alone,
  and when they stop, the glass comes all the way back up.
*/
{
  const { GlassPress, glassDepth } = await import('../src/lib/glassPress.ts');
  const { kickDepth, kickPress } = await import('../src/lib/squish.ts');
  // Beat Squeeze full on the whole glass, a kick's usual bass (0.8), as stepDish asks of kickPress and kickDepth.
  const press = kickPress(0.001, 0, undefined, true);
  const L = 128, radii = press.radii, depth = glassDepth(kickDepth(1, 0.8, 1) * press.share, radii.length), step = 1 / 30;
  const run = (beat, seconds) => {
    const g = new GlassPress(), out = new Float32Array(L * L);
    let next = 0;
    for (let t = 0; t < seconds; t += step) {
      if (t >= next && t < seconds - 1) { g.press(L, L / 2, L / 2, radii, depth); next += beat; }
      g.step(L, step, 0, out);
    }
    return { deepest: g.deepest, kicks: g.kicksPressed, left: -out[L / 2 + (L / 2) * L], live: g.live };
  };
  const one = run(100, 3), close = run(0.27, 6);
  check('kicks closer than the glass\'s own press go no deeper than one kick alone',
    one.kicks === 1 && close.kicks >= 15 && close.deepest <= one.deepest * 1.001,
    `one kick ${one.deepest.toFixed(4)} deep at the middle; ${close.kicks} kicks every 0.27 s ${close.deepest.toFixed(4)}`);
  check('and when they stop, the glass comes all the way back up', !close.live && Math.abs(close.left) < 1e-6,
    `${close.live ? 'still pressing' : 'let go'}, the middle ${close.left.toExponential(1)} from rest`);
}

// The step loop and, since it was split by part (PLAN 50c-7c), its parts: step.ts first, so what is asked of
// the loop's own text (the hold told, then asked, before the loop) is found there as it was, then the part
// modules, where the kick's reactions went as they were (the bass's next area in stepMusic.ts; the rock, the
// squeeze and the accent in stepDish.ts). One text, so "none reads the frame's own kick" is asked of them all.
const FRAME = new URL('../src/engine/frame/', import.meta.url);
const step = ['step.ts', 'stepHands.ts', 'stepEvolve.ts', 'stepHandover.ts', 'stepMusic.ts', 'stepDish.ts']
  .map((f) => readFileSync(new URL(f, FRAME), 'utf8')).join('\n');
const clock = readFileSync(new URL('../src/lib/beatClock.ts', import.meta.url), 'utf8');
const debug = readFileSync(new URL('../src/engine/debug.ts', import.meta.url), 'utf8');
const ASK = 'const kickNow = plateKick.take(simSteps > 0, showNow());';
const ask = step.indexOf(ASK);
// The loop in code, not the module's header comment that names it.
const body = step.indexOf('): void => {');
const loop = step.indexOf('for (let simStep = 0; simStep < simSteps; simStep++)', body);
const TELL = /if \(kickRef\.current\.kick\) plateKick\.decide\(songClockRef\.current, kickRef\.current\.predicted, showNow\(\)\);/;
const told = step.search(TELL);
check('the beat clock carries the hold, and the step loop takes it from there',
  /readonly plate = new PlateKick\(\);/.test(clock) && /const plateKick = beatClockRef\.current\.plate;/.test(step));
check('the step loop holds the clock\'s kick with the song clock and the clock\'s lead, before it asks',
  told > 0 && told < ask);
check('and asks once a frame, before the step loop', body > 0 && ask > body && loop > ask && step.indexOf('.take(simSteps', ask + ASK.length) < 0);
const left = (step.match(/kickRef\.current\.kick && simStep === 0/g) ?? []).length;
const reads = (step.match(/kickNow && simStep === 0/g) ?? []).length;
check('and every kick reaction in the step loop reads that answer', left === 0 && reads >= 2,
  `${reads} read it, ${left} still read the frame's own kick`);
check('the accent weighs the kick at the beat it was decided for',
  /const accentAt = plateKick\.meant\(currentSettings\.beatLead\);/.test(step));
check('and the debug handle hands `npm run squeeze` the ledger', /plateKicks: \(\) => beatClockRef\.current\.plate\.counts\(\)/.test(debug));

console.log(failed ? `\n${failed} line(s) failed` : '\nall lines pass');
process.exit(failed ? 1 : 0);
