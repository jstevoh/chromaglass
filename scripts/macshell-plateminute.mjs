/**
 * The native Mac app: what the helper's plate did since it was last asked
 * (PLAN 54r-1n-s2). Part of `npm run macshell` (its core half, anywhere with Swift).
 *
 * The show soak (`npm run nativesoak -- --show --metal`) judges the plate a show is drawn
 * with by asking the app once a minute: the page posts `plate-minute`, and the app answers
 * with the frames the helper handed over, how many of them fed a wall, over how long, and
 * the longest time with no frame. The soak's stall mark is that last number against a two
 * second bar, for three hours, so the arithmetic behind it is the thing a wrong answer
 * would hide in. It lives in the core as `PlateMinute` (PlateMinute.swift), with no window
 * and no GPU, and this asks it known answers through `cgshell-probe plateminute`.
 *
 * The two ways it could be wrong and still look right, each with its own line below:
 *
 *   a helper that stopped. Between its last two frames there was a sixtieth of a second,
 *   and a gap that only measured frame to frame would say so for ever after. The gap
 *   counts up to the asking.
 *
 *   a stall over the turn of a minute. The soak resets the counts each minute. A plate
 *   silent from 58 s to 61.5 s is silent for 3.5 s; cut at the minute it would read as 2 s
 *   and 1.5 s, and both pass a bar of "longer than 2 s". The last frame's time is kept
 *   across the reset, so the minute the stall ended in carries its whole length.
 *
 * Times are whole microseconds, as the plate clock's are, and the probe answers in whole
 * microseconds, so every expectation is an integer worked by hand in the comment above it.
 *
 * The app's own side (the meter that holds a `PlateMinute`, the two lines in the plate
 * that feed it and the bridge message that reads it) is AppKit code no probe can run, so
 * each place is held to its text, as the plate clock's are. What the meter reads on a Mac
 * (frames a second, the helper's footprint) is the soak's own reading there:
 * docs/plan/needs/54r-1n-s2-wall-mbp.md.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function minuteCore({ check, probeSays, root }) {
  const run = (events) => {
    const r = probeSays('plateminute', JSON.stringify(events));
    if (r.status !== 0) throw new Error(`cgshell-probe plateminute: status ${r.status} ${r.stderr || r.stdout}`);
    const reads = JSON.parse(r.stdout.trim().split('\n').pop()).reads;
    const asked = events.filter(([what]) => what === 'read' || what === 'reset').length;
    if (!Array.isArray(reads) || reads.length !== asked) throw new Error(`cgshell-probe plateminute answered ${reads?.length} readings of ${asked}`);
    return reads;
  };
  const is = (name, got, want) => check(`plate minute: ${name}`, JSON.stringify(got) === JSON.stringify(want),
    `[frames, fed, microseconds counted, longest gap in microseconds] ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  // Frames `every` microseconds apart, the first at `from` and none after `to`.
  const frames = (from, to, every, what = 'frame') => Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => [what, from + i * every]);

  // The control. A plate at 60 a second for one second: frames k = 1..59 at k x 16,667 us
  // (the 59th at 983,353), asked at 1,000,000. 59 frames, none to a wall, over 1,000,000 us;
  // the longest gap is the 16,667 between two frames (the 16,647 up to the asking is shorter).
  is('sixty frames a second for a second reads 59 frames and a sixtieth of a second\'s gap',
    run([['began', 0], ...frames(16667, 983353, 16667), ['read', 1000000]]), [[59, 0, 1000000, 16667]]);
  // The same second with a wall fed from the 30th frame on: frames 30..59 are 30 frames.
  is('the frames that fed a wall are counted beside the whole',
    run([['began', 0], ...frames(16667, 483343, 16667), ...frames(500010, 983353, 16667, 'fed'), ['read', 1000000]]), [[59, 30, 1000000, 16667]]);
  // A plate that began and never drew is silent from its beginning: 5 s at 5 s.
  is('a plate that never drew is silent from the moment it began',
    run([['began', 0], ['read', 5000000]]), [[0, 0, 5000000, 5000000]]);
  // A helper that stopped after its 59th frame (983,353), asked at 41,000,000: the gap is
  // 41,000,000 - 983,353 = 40,016,647, not the 16,667 between its last two frames.
  is('a helper that stopped: the gap runs up to the asking, not to its last frame',
    run([['began', 0], ...frames(16667, 983353, 16667), ['read', 41000000]]), [[59, 0, 41000000, 40016647]]);
  // A stall over the turn of a minute. A frame every second from 1 s to 58 s (58 frames),
  // the minute's reset at 60 s (gap 60 - 58 = 2 s exactly, which is not longer than 2 s),
  // then nothing until 61.5 s and a frame every second to 119.5 s (59 frames), reset at
  // 120 s. The second minute's gap is 61.5 - 58 = 3.5 s; cut at the minute it would be 1.5 s.
  is('a stall over the turn of a minute is one stall, in the minute it ended',
    run([['began', 0], ...frames(1000000, 58000000, 1000000), ['reset', 60000000], ...frames(61500000, 119500000, 1000000), ['reset', 120000000]]),
    [[58, 0, 60000000, 2000000], [59, 0, 60000000, 3500000]]);
  // An asking that does not reset leaves the counts running: 2 frames by 250,000 us (at
  // 100,000 and 200,000), 4 by 450,000 (300,000 and 400,000 too). A reset at 450,000 then
  // answers the same 4 and starts again: one frame at 500,000, asked at 600,000, is 1
  // frame over 150,000 us with a gap of 100,000 (from the frame at 400,000, before the reset).
  is('an asking with no reset leaves the counts running, and a reset starts them at the asking',
    run([['began', 0], ...frames(100000, 200000, 100000), ['read', 250000], ...frames(300000, 400000, 100000), ['read', 450000], ['reset', 450000], ['frame', 500000], ['read', 600000]]),
    [[2, 0, 250000, 100000], [4, 0, 450000, 100000], [4, 0, 450000, 100000], [1, 0, 150000, 100000]]);
  // A second plate (the helper fell and another began at 2 s): nothing of the first is
  // carried, and it is silent from its own beginning: asked at 2.3 s, 0 frames over 300,000 us.
  is('a plate that begins again carries nothing of the one before',
    run([['began', 0], ...frames(100000, 900000, 100000, 'fed'), ['began', 2000000], ['read', 2300000]]), [[0, 0, 300000, 300000]]);

  const tight = (text) => text.replace(/\s+/g, '');
  const app = join(root, 'mac/Sources/ChromaGlassNative');
  // The plate is one file today and is being split (13-native-6b-22c): every file of its
  // name is read, so a pure move between them keeps these lines true.
  const plate = tight(readdirSync(app).filter((f) => /^DawnPlate.*\.swift$/.test(f)).sort().map((f) => readFileSync(join(app, f), 'utf8')).join('\n'));
  const meter = tight(readFileSync(join(app, 'PlateMinuteReport.swift'), 'utf8'));
  const show = tight(readFileSync(join(app, 'ShowWindow.swift'), 'utf8'));
  const page = readFileSync(join(root, 'scripts/nativesoakPage.mjs'), 'utf8');
  const pin = (name, ok) => check(`plate minute, the app: ${name}`, ok, ok ? '' : 'the text this line holds is gone from the source');
  const took = 'drawn+=1if!options.draft{PlateMinuteMeter.shared.took(fed:feed!=nil)}';
  pin('a frame is counted where the plate puts it up, past the frames the helper kept back, and never a draft\'s',
    plate.includes(took) && plate.includes('kept+=1return}') && plate.indexOf('kept+=1return}') < plate.indexOf(took));
  pin('the meter begins with the plate, after the plate has reset its own wall\'s counts',
    plate.includes('_=wall.stateAndReset(true)if!options.draft{PlateMinuteMeter.shared.began(wall:wall,helper:child.processIdentifier)}'));
  pin('the meter\'s arithmetic is the core\'s, on the clock the plate keeps',
    meter.includes('minute.began(at:CACurrentMediaTime())') && meter.includes('minute.took(at:CACurrentMediaTime(),fed:fed)')
    && meter.includes('letreading=minute.read(at:CACurrentMediaTime(),reset:reset)'));
  pin('the meter reads the laptop\'s wall and never resets it (the plate\'s own report reads the same counts)',
    meter.includes('wall.stateAndReset(false)') && !meter.includes('stateAndReset(true)'));
  pin('the helper\'s memory is its physical footprint, asked of the kernel',
    meter.includes('proc_pid_rusage(pid,RUSAGE_INFO_V4,$0)') && meter.includes('Double(info.ri_phys_footprint)/1_048_576'));
  pin('the bridge answers plate-minute to the show\'s window alone, with the reset the page asked for',
    show.includes('case"plate-minute":') && show.includes('guardmessage.webView===webelse{replyHandler(nil,"theshow\'swindowonly");return}replyHandler(PlateMinuteMeter.shared.report(reset:(bodyas?[String:Any])?["reset"]as?Bool??false),nil)'));
  pin('the soak\'s page asks by that name', page.includes("name: 'plate-minute', body: { reset: reset }"));
}
