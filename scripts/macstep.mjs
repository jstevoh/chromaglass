/**
 * `npm run macstep`: a stepped film from the native Mac app steps the page's own show clock
 * with the helper's frames (PLAN 13-native-film-1c), and the app asks its frames on their own
 * pace, not the wall's refresh (13-native-film-1f), proven in the cloud where it can be.
 *
 * What was wrong. `npm run nativefilm` put the helper's engine on a fixed show clock, one
 * 1/fps tick a frame (13-native-film-1, `npm run helperstep`), but in page mode the look is
 * the page's: Evolve's drift, the look fades, the sequencer and the glides run in the web view
 * on its own show clock (src/lib/showClock.ts), which stayed the wall's. A take that drew at
 * 3.7 frames a wall second (the MacBook Pro, 12-23) put a four-second fade in a fifteenth of a
 * second of film. The app now tells the page the film's rate (`stepped`) and steps it to each
 * frame before the helper draws it (`showStep`); the page answers once its timers fired, React
 * committed and the ride was laid (src/components/plateMacStep.ts, through macThread).
 *
 * What runs here is the page's half, the real macThread on a fake door, with the real show
 * clock and a timer as the page's automations make them:
 *
 * - `stepped` at 60 fixes the clock and answers frame 0; the engine's reader never hears it.
 * - 60 steps, one a frame: a 250 ms interval fires exactly 4 times, a one-shot at 1 s (the
 *   look fades' back-look timer, src/app/useLookFades.ts) fires once, at frame 60, each step
 *   answers its own frame, and the ride laid after it is posted before the answer, so the
 *   helper has the settings before the draw.
 * - A catch-up: a step to frame 120 from 60 answers 120 in one answer, the interval at 8.
 * - A second `stepped` (a page that reopened its plate) keeps the clock where it is.
 * - Every other line still reaches the reader; a line that is not JSON is counted, not read.
 * - The control: with the clock given back, a step answers -1 and fires nothing, which is what
 *   a page on the wall's clock would have done for the whole film.
 *
 * The app's half is Swift, which only a Mac builds, so it is read as text for the shape the
 * page's half depends on: the answers are the app's own (their case sends nothing on to the
 * helper), a stepped film's refresh asks nothing itself but calls the stepped ask, and that
 * ask waits for the last frame to be answered and copied. The film it makes, and how fast, is
 * the MacBook Pro's: `npm run nativefilm` (docs/plan/needs/13-native-film-1-mbp.md).
 */
import { readFileSync } from 'node:fs';
import { dawnPlateSource } from './dawnPlateSource.mjs';
import { macThread } from '../src/components/plateMac.ts';
import { showInterval, clearShowInterval, endFixedClock, fixedClock } from '../src/lib/showClock.ts';

let failed = 0;
const line = (ok, text) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };

const posted = [];
let listener = null;
const door = { post: (l) => { posted.push(JSON.parse(l)); return true; }, listen: (h) => { listener = h; } };
const heard = [];
const thread = macThread(door, (m) => heard.push(m), () => {});
let laid = 0;
thread.afterStep = () => { laid++; door.post(JSON.stringify({ type: 'settings', ride: laid })); };
const say = (m) => listener(typeof m === 'string' ? m : JSON.stringify(m));
const answers = (type) => posted.filter((p) => p.type === type);

// An automation already running on the wall when the film starts (a look journey begun before
// Record): made on the live clock, it must move to the film's once the clock is fixed.
let early = 0;
showInterval(() => { early++; }, 500, 'macstep-early');

say({ type: 'stepped', fps: 60 });
const first = answers('steppedPage');
line(first.length === 1 && first[0].fps === 60 && first[0].frame === 0 && heard.length === 0 && fixedClock()?.fps === 60,
  `stepped at 60: the page answered ${JSON.stringify(first)} (bar one answer, fps 60, frame 0), its clock ${JSON.stringify(fixedClock())}, the reader heard ${heard.length} (bar 0)`);

let fires = 0, once = 0, onceAt = -1;
showInterval(() => { fires++; }, 250, 'macstep-interval');
const shot = showInterval(() => { clearShowInterval(shot); once++; onceAt = fixedClock()?.frame ?? -1; }, 1000, 'macstep-once');

posted.length = 0;
for (let k = 1; k <= 60; k++) say({ type: 'showStep', frame: k });
const steps = answers('showStepped');
const ordered = steps.every((s, i) => s.frame === i + 1);
// Each answer follows its own ride: post k*2 is the ride, k*2+1 the answer.
const rideFirst = posted.every((p, i) => (i % 2 === 0 ? p.type === 'settings' && p.ride === i / 2 + 1 : p.type === 'showStepped'));
line(steps.length === 60 && ordered && fires === 4 && early === 2 && once === 1 && onceAt === 60 && laid === 60 && rideFirst,
  `60 steps: ${steps.length} answers (bar 60, each its own frame: ${ordered}), the 250 ms interval fired ${fires} (bar 4), the 500 ms one made on the wall before the film ${early} (bar 2), the 1 s one-shot ${once} at frame ${onceAt} (bar 1 at 60), the ride laid ${laid} (bar 60), each ride posted before its answer: ${rideFirst}`);

posted.length = 0;
say({ type: 'showStep', frame: 120 });
const caught = answers('showStepped');
line(caught.length === 1 && caught[0].frame === 120 && fires === 8 && early === 4 && once === 1 && laid === 61,
  `a catch-up from 60 to 120: ${caught.length} answer at ${caught[0]?.frame} (bar 1 at 120), the intervals at ${fires} and ${early} (bar 8 and 4), the one-shot still ${once} (bar 1), the ride laid once more (${laid}, bar 61)`);

posted.length = 0;
say({ type: 'stepped', fps: 60 });
const again = answers('steppedPage');
line(again.length === 1 && again[0].frame === 120 && fixedClock()?.frame === 120,
  `a second stepped (a page that reopened its plate): answered frame ${again[0]?.frame} (bar 120: the clock kept, not begun again)`);

say({ type: 'ready', engine: 'webgpu' });
say('not a line');
line(heard.length === 1 && heard[0].type === 'ready' && thread.counts.unread === 1,
  `every other line reaches the reader: heard ${heard.map((m) => m.type).join(', ') || 'nothing'} (bar ready), ${thread.counts.unread} unread (bar 1)`);

// The control, the clock given back: what a page on the wall's clock says to every step, so the
// app counts it `refused` and films the look as before. (The other control, a macThread that does
// not route the step words, turns the six lines above red: the reader hears them and nothing
// answers; checked by hand on a bundled copy when this check was written.)
endFixedClock();
posted.length = 0;
for (let k = 121; k <= 180; k++) say({ type: 'showStep', frame: k });
const refused = answers('showStepped');
line(refused.length === 60 && refused.every((s) => s.frame === -1) && heard.length === 1,
  `the control, the clock given back: 60 steps answered ${[...new Set(refused.map((s) => s.frame))].join(', ')} (bar -1), the reader heard none of them`);

// The app's half, as text (Swift builds only on a Mac): the plate's class whole, its extensions too
// (dawnPlateSource.mjs). `//` comments are taken out first, so a comment naming a call is not the call.
const swift = dawnPlateSource().replace(/\/\/[^\n]*/g, '');
const cut = (a, ends) => { if (a < 0) return ''; const e = ends.map((x) => swift.indexOf(x, a + 1)).filter((x) => x > 0); return swift.slice(a, Math.min(...e)); };
const answersCase = cut(swift.indexOf('case "steppedPage", "showStepped":'), ['\n        case ', '\n        default:']);
const tick = cut(swift.indexOf('private func tick('), ['\n    }\n']);
const ask = cut(swift.indexOf('private func stepAsk('), ['\n    }\n']);
const openCase = cut(swift.indexOf('case "open":'), ['\n        case ', '\n        default:']);
const keepsAnswers = (c) => c.includes('if type == "steppedPage" { self.filmStep.pageSays(frame) } else { self.filmStep.pageStepped(frame) }')
  && /stepAsk\(\)/.test(c) && !/\bsend(Line)?\(|waiting\.append|fallthrough/.test(c);
const tickSteps = (t) => { const s = t.indexOf('if options.filmStep > 0 { stepAsk(); return }'), a = t.indexOf('asked.count < options.inFlight'); return s > 0 && a > s; };
const askWaits = (f) => f.includes('guard options.filmStep > 0, asking, !resizing, !filmEnded, asked.isEmpty, holding.isEmpty else { return }')
  && /switch filmStep\.next\(\)/.test(f) && /case \.tellPage\(let f\):[^\n]*\n[^\n]*self\?\.say\(\["type": "showStep", "frame": f\]\)/.test(f)
  && /filmSteps/.test(f);
const opensPage = (c) => /opened = true[\s\S]*if options\.filmStep > 0 \{ fixPageClock\(\) \}/.test(c) && /private func fixPageClock\(\) \{\s*say\(\["type": "stepped", "fps": options\.filmStep\]\)/.test(swift);
const step = readFileSync('mac/Sources/ChromaGlassNative/FilmStep.swift', 'utf8').replace(/\/\/[^\n]*/g, '');
const stepsFirst = (t) => t.includes('guard pageSteps, pageAt < asked else { return .draw(asked) }') && /if owed \{ return \.wait \}/.test(t);
line(keepsAnswers(answersCase) && tickSteps(tick) && askWaits(ask) && opensPage(openCase) && stepsFirst(step),
  `the app: the page is told the rate when it opens its plate (${opensPage(openCase)}); its answers have their own case, each read as itself and not sent on (${keepsAnswers(answersCase)}); a stepped refresh asks nothing itself, it calls stepAsk before the refresh's own ask (${tickSteps(tick)}); stepAsk waits for the last frame answered and copied, tells the page the step and names --film's frame (${askWaits(ask)}); a page that steps is stepped before every frame and told once (${stepsFirst(step)})`);
const swapped = answersCase.replace('pageSays(frame) } else { self.filmStep.pageStepped(frame)', 'pageStepped(frame) } else { self.filmStep.pageSays(frame)');
line(!keepsAnswers(answersCase + '\n sendLine(line)') && !keepsAnswers(answersCase + '\n waiting.append(line)') && !keepsAnswers(swapped) && !keepsAnswers('')
  && !tickSteps(tick.replace('if options.filmStep > 0 { stepAsk(); return }', ''))
  && !askWaits(ask.replace('asked.isEmpty, holding.isEmpty', 'asked.isEmpty || holding.isEmpty')) && !askWaits(ask.replace('self?.say(["type": "showStep", "frame": f])', '_ = f'))
  && !opensPage(openCase.replace('fixPageClock()', '')) && !stepsFirst(step.replace('pageAt < asked', 'pageAt <= asked')),
  'control: an answer case that sends the line on or swaps the two answers, a refresh that asks for itself, an ask that does not wait for the copy or never tells the page, an open that never tells it the rate, or a step rule that draws before the page stands at the frame, fails it');
// The page's own wiring, as text with comments taken out: the worker plate hands its ride to the
// thread where it starts its ride loop, the look fades time the back look on the show clock, and
// the step is ticked inside one flushSync (so React has committed what the timers set before the
// answer: a commit cannot be watched in node with no renderer, so this one is read).
const bare = (f) => readFileSync(f, 'utf8').replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
const worker = bare('src/components/plateWorker.ts'), fades = bare('src/app/useLookFades.ts'), stepTs = bare('src/components/plateMacStep.ts');
const rides = (w) => /frame = requestAnimationFrame\(rideFrame\);\s*if \(macW\) macW\.afterStep = layRide;/.test(w);
const fadesOnShow = (f) => !/\b(setTimeout|setInterval|requestAnimationFrame)\(/.test(f) && /const once = showInterval\(/.test(f) && /backLeavingTimer\.current = once;/.test(f);
const flushed = (t) => /flushSync\(\(\) => \{[^}]*tickFixedClock\(\)/.test(t);
line(rides(worker) && fadesOnShow(fades) && flushed(stepTs),
  `the page: the ride is laid after every step (${rides(worker)}), the look fades keep no wall timer and time the back look on the show clock (${fadesOnShow(fades)}), the step ticks inside flushSync (${flushed(stepTs)})`);
line(!rides(worker.replace('if (macW) macW.afterStep = layRide;', '')) && !fadesOnShow(fades.replace('const once = showInterval(', 'const once = setInterval(')) && !flushed(stepTs.replace('flushSync(() => {', '(() => {')),
  'control: a worker that never hands its ride over, a back look on a wall interval, or a step ticked outside flushSync, fails it');

console.log(`${failed ? 'FAIL' : 'ok  '} macstep: ${failed} failed`);
process.exit(failed ? 1 : 0);
