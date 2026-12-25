// How often the native Mac app asks a camera on the plate for a frame
// (mac/Sources/ChromaGlassShellCore/CameraRate.swift, PLAN 13-native-6b-3k). Part of
// `npm run macshell`'s core: the choice is driven through `cgshell-probe camerarate` on made
// lists of rates, and the app's half (AVFoundation, no camera in CI) is read from its source.
//
// The picked window asked for sixty frames a second and the camera beside it asked for
// nothing, so a camera whose format comes up at 120 handed the plate two frames for every
// one it can show. What is held here:
//   - a camera running faster than the plate is asked for the plate's rate, or the nearest
//     one above it, and never for less than the plate shows;
//   - one at or under the plate's rate is not touched;
//   - the answer is always inside a range the camera offers. AVFoundation raises an exception
//     Swift cannot catch for a duration outside them, so this one is a crash in a show, and it
//     is held over a few thousand made cameras as well as the known ones;
//   - the app asks after the session has chosen the format, holding the device's lock from
//     before it reads the ranges until the session runs, with the range's own duration at its
//     ends, and lets go at the close.
// Whether a real 120 Hz camera then delivers sixty is a Mac's reading
// (docs/plan/needs/13-native-6b-3k-mbp.md).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bare } from './macshell-plate.mjs';

export function cameraRateCore({ check, probeSays, root }) {
  const ask = (plate, now, ranges) => {
    const r = probeSays('camerarate', String(plate), now === null ? '-' : String(now), JSON.stringify(ranges));
    if (r.status !== 0) throw new Error(`cgshell-probe camerarate: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop()).ask;
  };
  const one = (...rates) => rates.map((r) => [r, r]);
  const said = (a) => (a ? `${a.range} ${a.duration} ${a.rate}` : 'left alone');

  // Each: what it is, what the camera runs at (null: it does not say), its ranges, and the
  // answer: the range's place, which duration of it, the rate that makes.
  const cases = [
    ['1 to 120, running at 120', 120, [[1, 120]], '0 plate 60'],
    ['single rates 30, 60, 120', 120, one(30, 60, 120), '1 fastest 60'],
    ['broadcast rates, 59.94 and 119.88', 119.88, one(29.97, 59.94, 119.88), '1 fastest 59.94'],
    ['1 to 60 beside 1 to 120: the end of a range before the inside of one', 120, [[1, 120], [1, 60]], '1 fastest 60'],
    ['59.94 beside a single 60: the nearer of two that would do', 120, one(59.94, 60, 120), '1 fastest 60'],
    ['up to 59.5 beside 1 to 120: 60 itself is offered', 120, [[1, 59.5], [1, 120]], '1 plate 60'],
    ['59.5 alone under 120: near enough to be the plate\'s', 120, one(59.5, 120), '0 fastest 59.5'],
    ['59.3 alone under 120: not near enough', 120, one(59.3, 120), 'left alone'],
    ['60.5: near enough', 120, one(60.5, 120), '0 fastest 60.5'],
    ['60.7: the next one above', 120, one(60.7, 120), '0 slowest 60.7'],
    ['one the wrong way round before the good ones: the place is the list\'s own', 120, [[120, 1], [30, 30], [60, 60], [120, 120]], '2 fastest 60'],
    ['60 to 240', 240, [[60, 240]], '0 slowest 60'],
    ['no 60, a 90', 120, one(30, 90, 120), '1 slowest 90'],
    ['90 to 120', 120, [[90, 120]], '0 slowest 90'],
    ['a camera that does not say what it runs at', null, one(30, 60, 120), '1 fastest 60'],
    ['24, 30 and 120: 30 would be half the movement', 120, one(24, 30, 120), 'left alone'],
    ['120 alone', 120, one(120), 'left alone'],
    ['already at 30, though it could do 120', 30, [[1, 120]], 'left alone'],
    ['already at 60', 60, [[1, 120]], 'left alone'],
    ['a 60 written 60.00024', 60.00024, [[5, 60.00024]], 'left alone'],
    ['a 30 fps webcam', 30, [[15, 30]], 'left alone'],
    ['no ranges at all', 120, [], 'left alone'],
    ['a range the wrong way round and one of nothing', 120, [[120, 1], [0, 0]], 'left alone'],
  ];
  const wrong = cases.map(([what, now, ranges, want]) => [what, said(ask(60, now, ranges)), want]).filter(([, got, want]) => got !== want);
  check('a camera faster than the plate is asked for the plate\'s rate, or the next one above it; one no faster, and one with nothing between, is left alone',
    wrong.length === 0, wrong.length ? `wrong: ${wrong.map(([w, got, want]) => `${w}: ${got} (want ${want})`).join('; ')}` : `${cases.length} cameras`);

  // Every camera that can be made of these rates, one range or two, at each rate it could be
  // running at. The probe is a process a question, so a few hundred and not every pair.
  const rates = [15, 29.97, 59.94, 60, 90, 120];
  const spans = rates.flatMap((lo, i) => rates.slice(i).map((hi) => [lo, hi]));
  let asked = 0;
  let cameras = 0;
  const bad = [];
  for (let i = 0; i < spans.length; i++) for (const j of [i, (i * 5 + 3) % spans.length, (i * 11 + 7) % spans.length]) {
    const ranges = i === j ? [spans[i]] : [spans[i], spans[j]];
    const now = Math.max(...ranges.map(([, hi]) => hi));
    const a = ask(60, now, ranges);
    cameras++;
    // The camera could have been slowed: something it offers lies from the plate's rate up to
    // under what it runs at. Worked out here from the ranges alone, not by the app's steps.
    const could = now > 60.6 && ranges.some(([lo, hi]) => hi >= 59.4 && Math.max(lo, 59.4) < now * 0.99);
    if (!a) { if (could) bad.push(`${JSON.stringify(ranges)} left at ${now}`); continue; }
    asked++;
    const [lo, hi] = ranges[a.range];
    const own = { fastest: hi, slowest: lo, plate: 60 }[a.duration];
    // Inside for good: the plate's own duration only strictly between the two ends.
    const inside = a.duration === 'plate' ? lo < 60 && 60 < hi : own === a.rate;
    const least = Math.min(...ranges.filter(([, h]) => h >= 59.4).map(([l]) => Math.max(l, 59.4)));
    if (!inside || a.rate !== own || a.rate < 59.4 || a.rate >= now || a.rate > least * 1.0203) bad.push(`${JSON.stringify(ranges)} at ${now}: ${said(a)}`);
  }
  check('over made cameras the rate asked is always one the camera offers, never under the plate\'s, under what it ran at, and the lowest such; and a camera that could be slowed is',
    bad.length === 0 && asked >= 20 && cameras - asked >= 10, bad.length ? `${bad.length} wrong: ${bad.slice(0, 5).join('; ')}` : `${cameras} cameras, ${asked} slowed, ${cameras - asked} left alone`);

  const refused = [['sixty', '-', '[]'], ['60', 'fast', '[]'], ['60', '-', '[[60]]'], ['60', '-', 'none'], ['60', '-']].map((a) => probeSays('camerarate', ...a).status);
  check('a question that is no question is refused, not answered "leave it alone"', refused.every((s) => s === 64), `statuses ${refused.join(' ')}`);

  // ── the app's half, from its source, comments out ──
  const film = bare(readFileSync(join(root, 'mac/Sources/ChromaGlassNative/FilmCapture.swift'), 'utf8')).replace(/\s+/g, '');
  const body = (from, to) => { const i = film.indexOf(from); const j = film.indexOf(to, i + from.length); return i < 0 || j < 0 ? '' : film.slice(i, j); };
  const open = body('session.beginConfiguration()', 'returnfilm');
  const start = body('privatefuncstartAtThePlatesRate(', 'privatestaticfuncrate(');
  const rate = body('privatestaticfuncrate(', 'funccloseCamera(');
  const shut = body('funcshutCamera(', 'cameraName=nil');
  const inOrder = (text, ...parts) => parts.every((p) => text.split(p).length === 2) && parts.every((p, i) => i === 0 || text.indexOf(p) > text.indexOf(parts[i - 1]));
  // These three are held whole, not by the order of their parts: held by order, the camera's
  // two rates could be swapped, its ranges taken from another format (the crash) or the answer
  // thrown away, and the line stayed green. A change here is a change to what a show's camera
  // is told, so it is written twice on purpose.
  const when = open === 'session.beginConfiguration()ifsession.canAddInput(input){session.addInput(input)}ifsession.canAddOutput(output){session.addOutput(output)}session.commitConfiguration()'
    + 'self.startAtThePlatesRate(session,device)self.camera=session}';
  const how = start === [
    'privatefuncstartAtThePlatesRate(_session:AVCaptureSession,_device:AVCaptureDevice){',
    // No lock: it runs at its own rate, and says so.
    'do{trydevice.lockForConfiguration()}catch{letwhy=error.localizedDescription',
    'DispatchQueue.main.async{self.fault("camera:itsratecouldnotbeset:\\(why)")}session.startRunning()',
    'letown:Any=Self.rate(device.activeVideoMinFrameDuration)??NSNull()cameraRate=["was":own,"asked":NSNull(),"held":own]return}',
    // Under it: read, choose, set.
    'letranges=device.activeFormat.videoSupportedFrameRateRangesletwas=Self.rate(device.activeVideoMinFrameDuration)',
    'letask=CameraRate.ask(plate:Double(Self.FPS),ranges:ranges.map{.init(slowest:$0.minFrameRate,fastest:$0.maxFrameRate)},now:was)',
    'ifletask{letduration:CMTimeswitchask.duration{case.fastest:duration=ranges[ask.range].minFrameDuration',
    'case.slowest:duration=ranges[ask.range].maxFrameDurationcase.plate:duration=CMTime(value:1,timescale:Self.FPS)}',
    'ifdevice.activeVideoMaxFrameDuration.isNumeric,device.activeVideoMaxFrameDuration<duration{device.activeVideoMaxFrameDuration=duration}',
    'device.activeVideoMinFrameDuration=durationcameraHeld=device}',
    // Running before the lock goes, then read back and said.
    'session.startRunning()device.unlockForConfiguration()letheld=Self.rate(device.activeVideoMinFrameDuration)',
    'cameraRate=["was":was??NSNull(),"asked":ask?.rate??NSNull(),"held":held??NSNull()]',
    'ifletask,letheld,held>ask.rate*1.01{DispatchQueue.main.async{self.fault("camera:askedfor\\(ask.rate)framesasecond,itkept\\(held)")}}}',
  ].join('');
  const reads = rate === 'privatestaticfuncrate(_shortest:CMTime)->Double?{shortest.isNumeric&&shortest.seconds>0?1/shortest.seconds:nil}'
    && /letFPS:Int32=60(?!\d)/.test(film);
  const letGo = inOrder(shut, 'camera?.stopRunning()', 'held.lockForConfiguration()', 'held.activeVideoMinFrameDuration=.invalid', 'held.activeVideoMaxFrameDuration=.invalid', 'held.unlockForConfiguration()', 'cameraHeld=nil');
  // Nowhere else, or a rate could be set without the lock and the rule both.
  const sets = film.split(/activeVideo(?:Min|Max)FrameDuration=(?!=)/).length - 1;
  const told = body('funcstate(', 'funccontentSharingPicker(').includes('"cameraRate":rate');
  check('the app asks the camera once its format is chosen, holds the device\'s lock from reading its ranges until it runs, hands back the range\'s own duration, lets go at the close, and reports the rate asked and held',
    when && how && reads && letGo && sets === 4 && told, `when ${when}, how ${how}, its rate read ${reads}, let go ${letGo}, set in ${sets} places (4), in the state ${told}`);
}
