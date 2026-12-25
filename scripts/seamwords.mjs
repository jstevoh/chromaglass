/*
 * The small words the engine's seam carries, each run on its own (PLAN
 * 50d-5c-1, 50d-5e-5, 50d-5e-6b, 50d-5e-6c). Node only, about a second.
 *
 *   npm run seamwords
 *
 * An engine in a web worker has no React, no screen and no window events. Four
 * things the page's plate got for nothing were lent to it, frozen, or missing:
 *
 *   1. what became of the plate's device. The engine called three React
 *      setters the component lent it. It says one word now (`TellDevice`),
 *      and the page turns the word into its setters. Checked: each word
 *      reaches its own setter and no other, no engine file names a setter,
 *      and the worker's host posts two of the words and answers the third
 *      itself;
 *   2. what the screen can show. The worker's `matchMedia` answered for ever
 *      as the page had when the plate opened, so a window dragged to an HDR
 *      projector kept the laptop's range. Checked: the page tells all its
 *      answers when one changes, the worker's lists turn and fire, the real
 *      `probeScreen` reads the new screen, and a list whose answer did not
 *      change says nothing. Control: the answers as they were at the open;
 *   3. the page's own events (the tab hidden, a licence bought, the screen, a
 *      hand's knock) as they are watched and posted, and let go of;
 *   4. the operator's own knock. A room's microphone hears the click of the
 *      hand on the glass, and the page takes that out of the beat by marking
 *      each gesture. The worker's ear had no marks, so it left a room's
 *      readings to the page's slower road. Checked on the worker's ear and
 *      the Mac app's: a marked knock is no kick, a kick with no hand near it
 *      is one, a mark that arrives after the knock and before the frame still
 *      takes it out, and what the frame counts by (`at`) goes back to the
 *      kick before. Controls: a reader with no marks, and one that judges
 *      only as the reading arrives, both let the knock through;
 *   5. every reading. The page's bands reached a worker ten times a second,
 *      the rate React's meters are drawn at. Checked on the function the ear
 *      hands out: a plate that asks for every reading gets each one and the
 *      ear's stop, and one that does not gets the view's.
 *
 * Each part is run on its own, so the lines that join them (the host's cases,
 * the component's lends, the four links that carry `every`) are read from the
 * source, whole: with only the parts checked, a host that dropped the word
 * passed all of them. What reading cannot show is that they run.
 *
 * Not here: the same on a real worker page (`npm run engineworker`, main's
 * Mac shard), and a window really dragged between two screens, which needs
 * two screens.
 */
import { readFileSync } from 'node:fs';
import { watchPage, isPageWord } from '../src/components/pageWords.ts';
import { watchMedia, pageGlobals, installPageGlobals } from '../src/engine/workerGlobals.ts';
import { makeWorkerEar } from '../src/engine/workerEar.ts';
import { makeMacEar } from '../src/engine/macEar.ts';
import { probeScreen } from '../src/lib/screenRange.ts';
import { EarWorkletReadings } from '../src/lib/earWorkletReadings.ts';
import { HandSounds, handSounds, HAND_HEARD_FOR_S } from '../src/lib/handSounds.ts';
import { SOURCE_NAMES } from '../src/lib/audioFeatures.ts';
import { createEarView, earNews } from '../src/hooks/useEarView.ts';

let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

/** A stand-in clock in ms: the ears, the marks and the worker's globals all read `performance.now`. */
let T = 1000;
Object.defineProperty(globalThis.performance, 'now', { value: () => T, configurable: true, writable: true });

// The page's half reaches the engine's mount, whose modules read WebGPU's flag names as they load: any numbers do, nothing here draws.
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUColorWrite ??= { RED: 1, GREEN: 2, BLUE: 4, ALPHA: 8, ALL: 15 };
const { hearDevice } = await import('../src/components/plateHost.ts');
const { failGpu } = await import('../src/engine/gpuState.ts');

/** Which of these lines a file's code does not hold: an empty answer is what each wiring check wants. */
const missing = (p, ...lines) => lines.filter((l) => !code(p).includes(l));
const code = (p) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').replace(/\s+/g, ' ');

// ------------------------------------------------------------ 1. the device's words
console.log('\n1. what became of the plate\'s device, said in one word');
{
  const said = [];
  let epoch = 4;
  const device = hearDevice({
    setFailure: (f) => said.push(['failure', f]),
    setLost: (l) => said.push(['lost', l]),
    setEpoch: (next) => { epoch = next(epoch); said.push(['epoch', epoch]); },
  });
  const failure = { failure: 'no-adapter', detail: 'none here' };
  const after = (word) => { said.length = 0; device(word); return JSON.stringify(said); };
  const got = [after({ type: 'failure', failure }), after({ type: 'failure', failure: null }), after({ type: 'lost', lost: true }), after({ type: 'lost', lost: false }), after({ type: 'rebuild' })];
  const want = [[['failure', failure]], [['failure', null]], [['lost', true]], [['lost', false]], [['epoch', 5]]].map((x) => JSON.stringify(x));
  check('each word reaches its own setter with its value, and no other', got.join() === want.join(), got.join(' '));

  // The setters' names, whole words, in the engine's code with its comments out.
  const SETTER = /\b(setGpuFailure|setGlLost|setGlEpoch|setFailure|setLost|setEpoch)\b/;
  const FILES = ['mount', 'start', 'guards', 'gpuState', 'workerHost'].map((f) => `src/engine/${f}.ts`);
  const naming = FILES.filter((f) => SETTER.test(code(f)));
  const speaks = ['mount', 'start', 'guards'].filter((f) => !/\btellDevice\b/.test(code(`src/engine/${f}.ts`)));
  check('no engine file names a React setter, and the three that see the device say the word', naming.length === 0 && speaks.length === 0,
    `${naming.join(', ') || 'none names one'}${speaks.length ? `; silent: ${speaks.join(', ')}` : ''}`);
  check('control: the line the engine had before is caught', SETTER.test('gpu.retryTimer = setTimeout(() => setGlEpoch((n) => n + 1), wait);'));
  // Naming the word is not saying it: an import alone passed the line above, with the caption never raised or never cleared.
  const START = 'src/engine/start.ts';
  const unsaid = missing(START, "glLostRef.current = true; tellDevice({ type: 'lost', lost: true });", "glLostRef.current = false; tellDevice({ type: 'lost', lost: false });");
  const rebuilds = code(START).split("tellDevice({ type: 'rebuild' })").length - 1;
  check('the engine says the device is lost and back where it marks it so, and asks for a rebuild at all three places', unsaid.length === 0 && rebuilds === 3,
    `${unsaid.join(' | ') || 'both said'}; ${rebuilds} rebuilds`);
  const gpu = {}, heard = [];
  failGpu(gpu, (w) => heard.push(w), failure);
  check('a device that never came is kept for the debug and said to the page', gpu.failure === failure && JSON.stringify(heard) === JSON.stringify([{ type: 'failure', failure }]), JSON.stringify(heard));
  const unlent = missing('src/components/LiquidVisualizer.tsx', 'hearDevice({ setFailure: setGpuFailure, setLost: setGlLost, setEpoch: setGlEpoch })', 'device: (word) => onDevice(word),', 'pageHost(emit, liveHeard, onDevice)');
  check('the component gives the reader its three setters, and the reader to both plates', unlent.length === 0, unlent.join(' | ') || 'all there');
  // `rebuild` was a bare remount until 54r-4g: after a real crash of the GPU process the browser gives the worker's old
  // canvas no more frames, so a rebuild that follows a loss asks the page for a new one and mounts when it comes. Every link
  // of that is held here, since any one of them missing leaves the plate black for good with the log saying it came back;
  // `crash.mjs --worker` crashes the process and looks.
  const HOST = 'src/engine/workerHost.ts';
  const host = missing(HOST, "device: (word) => { if (word.type === 'rebuild') rebuild(); else post(word); },",
    "function rebuild() { if (state.glLostRef.current && !surface) post({ type: 'canvasAsk' }); else setTimeout(remount, 0); }",
    'function remount() { unmount(); unmount = mountEngine(');
  check('the worker\'s host takes `rebuild` itself, asking for a new canvas after a loss, and posts the other two', host.length === 0, host.join(' | ') || 'all there');
  const taken = /case 'canvas': canvas = m\.canvas;.*?return;/.exec(code(HOST))?.[0] ?? '';
  const renewed = [
    ...missing('src/components/plateWorker.ts', "case 'canvasAsk': if (live) calls.canvas(); return;", "post({ type: 'canvas', canvas: across, rect: lastRect }, [across]);",
      'if (next && live && live.canvas !== next) live.renew(next);', 'mine.detach(); canvas = opened.canvas = next; mine = pointer = attachPagePointer(next, view, sink, boxes); sized.observe(next);'),
    ...missing('src/components/LiquidVisualizer.tsx', 'key={canvasKey}', 'canvas: () => setCanvasKey((k) => k + 1)', 'workerPlate?.renew(canvasRef.current)'),
    ...(taken.includes('remount();') ? [] : ["the host's `canvas` mounts nothing"]),
  ];
  check('the page answers that ask with a canvas of its own making, its hands and its box moved to it, and the host mounts on it', renewed.length === 0, renewed.join(' | ') || 'all there');
  check('the page\'s plate hands a posted word to the same reader', code('src/components/plateWorker.ts').includes("case 'failure': case 'lost': calls.device(m); return;"));
}

// ------------------------------------------------------------ a page to stand in for the real one
/** A window whose screen can change: `turn` gives new answers and tells each list whose answer changed, as a browser does. */
function fakePage(media) {
  const win = new EventTarget();
  // Node's EventTarget takes a bare `true` for capture when it adds a listener and not when it removes one, so
  // the pair every browser matches never lets go there. The options form is read the same both ways.
  const letGo = win.removeEventListener.bind(win);
  win.removeEventListener = (type, fn, o) => letGo(type, fn, typeof o === 'boolean' ? { capture: o } : o);
  const captured = [], listen = win.addEventListener.bind(win);
  win.addEventListener = (type, fn, o) => { if (o === true || o?.capture) captured.push(type); listen(type, fn, o); };
  const lists = [];
  win.matchMedia = (q) => {
    const l = new EventTarget();
    Object.defineProperty(l, 'matches', { get: () => !!media[q] });
    l.was = !!media[q];
    lists.push(l);
    return l;
  };
  win.location = { search: '', href: 'https://example.test/' };
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  return {
    win, doc, captured,
    turn(next) { media = { ...media, ...next }; for (const l of lists) { if (l.was !== l.matches) { l.was = l.matches; l.dispatchEvent(new Event('change')); } } },
  };
}
const LAPTOP = { '(dynamic-range: high)': false, '(color-gamut: p3)': true, '(pointer: coarse)': false, '(any-pointer: fine)': true };

// ------------------------------------------------------------ 2a. the page tells its screen
console.log('\n2. what the screen can show');
let told = null;
{
  const p = fakePage(LAPTOP);
  globalThis.window = p.win;
  const words = [];
  const stop = watchMedia((m) => words.push(m));
  const quiet = words.length;
  p.turn({ '(dynamic-range: high)': true });
  told = words[0];
  check('a window moved to an HDR screen tells the engine all four answers, once', quiet === 0 && words.length === 1
    && JSON.stringify(told) === JSON.stringify({ ...LAPTOP, '(dynamic-range: high)': true }), JSON.stringify(told));
  stop();
  p.turn({ '(dynamic-range: high)': false });
  check('a plate that is gone is told nothing more', words.length === 1, `${words.length} told`);
}

// ------------------------------------------------------------ 3. the page's events
console.log('\n3. the page\'s own events, posted');
{
  const p = fakePage(LAPTOP);
  globalThis.window = p.win;
  globalThis.document = p.doc;
  const posted = [];
  const stop = watchPage((m) => posted.push(m));
  const fire = (target, type, extra = {}) => { const e = new Event(type); for (const [k, v] of Object.entries(extra)) Object.defineProperty(e, k, { value: v }); target.dispatchEvent(e); };
  const each = () => {
    posted.length = 0;
    p.doc.visibilityState = 'hidden'; fire(p.doc, 'visibilitychange');
    fire(p.win, 'chromaglass:license-changed');
    fire(p.win, 'cg-license-changed');
    p.turn({ '(color-gamut: p3)': !p.win.matchMedia('(color-gamut: p3)').matches });
    fire(p.win, 'pointerdown', { timeStamp: 2500, pointerType: 'touch' });
    fire(p.win, 'pointerup', { timeStamp: 2600, pointerType: 'touch' }); // a finger lifting is silent
    fire(p.win, 'pointerup', { timeStamp: 2700, pointerType: 'mouse' });
    fire(p.win, 'keydown', { timeStamp: 2800, repeat: false });
    fire(p.win, 'keydown', { timeStamp: 2850, repeat: true }); // a held key sounds once
    fire(p.win, 'keyup', { timeStamp: 2900 });
    return posted.map((m) => m.type).join();
  };
  // Events here land on the window itself, where the phase cannot show, so it is read: a control that stops its own event must not hide the hand.
  check('the four gestures are heard on the way down, before any control can stop them', p.captured.join() === 'pointerdown,pointerup,keydown,keyup', p.captured.join());
  const types = each();
  check('the tab, the licence (both its names), the screen and each gesture that sounds are posted', types === 'visibility,license,license,media,handMark,handMark,handMark,handMark', types);
  const marks = posted.filter((m) => m.type === 'handMark').map((m) => m.at);
  check('a mark carries when the hand landed, in seconds, not when it was handled', marks.join() === '2.5,2.7,2.8,2.9', marks.join(', '));
  check('the tab\'s state goes with its word', posted[0].visibility === 'hidden', posted[0].visibility);
  // Both ways round: a page word taken for the engine's would go through the Mac's door, and an engine word taken for the page's would never reach the helper.
  const own = ['resize', 'frame', 'calls', 'visibility', 'license', 'media', 'handMark'].filter((type) => !isPageWord({ type }));
  const engines = ['settings', 'desk', 'hands', 'gesture', 'command', 'ear', 'tempo', 'scene', 'picture', 'render', 'ask', 'clock'].filter((type) => isPageWord({ type }));
  check('they are the page\'s own words to a worker with the canvas\'s three, and none of the engine\'s set is', posted.every(isPageWord) && own.length === 0 && engines.length === 0,
    `not the page's: ${own.join() || 'none'}; taken from the engine: ${engines.join() || 'none'}`);
  stop();
  const late = each();
  check('a plate that is gone posts nothing more', late === '', late || 'none');
  const loose = [...missing('src/components/plateWorker.ts', 'const unwatch = mac ? null : watchPage(post);', 'unwatch?.();'),
    ...missing('src/engine/workerHost.ts', "case 'handMark': ear.hand(m.at); return;", "case 'media': globals.media(m.media); return;", 'hear: ear.hear,')];
  check('a worker\'s plate listens from its open to its end, and the host gives the mark to its ear and the screen to its globals', loose.length === 0, loose.join(' | ') || 'all there');
}

// ------------------------------------------------------------ 4. the operator's own knock
console.log('\n4. the operator\'s own knock in a room\'s microphone');
{
  const quiet = () => ({ hit: false, strength: 0, at: null, last: 0 });
  /**
   * One reading off the audio thread: a hit at `kick` seconds, or none, heard as a kick, a snare
   * and a beat at once. The plate counts by the beat before the kick (`beatAt`, lib/hitSource.ts),
   * so a knock taken out of the kick alone would still pulse it. The context's clock is the page's here.
   */
  const message = (t, hops, kick, room) => {
    const onsets = Object.fromEntries(SOURCE_NAMES.map((n) => [n, quiet()]));
    const hit = () => ({ hit: true, strength: 0.8, at: kick, last: kick });
    if (kick !== null) { onsets.kick = hit(); onsets.snare = hit(); }
    return { reading: { time: t, onsets, beat: kick === null ? quiet() : hit() }, t, hops, room };
  };
  const port = () => ({ close() {}, onmessage: null });

  /**
   * One run on the worker's ear: an earlier kick heard at 1.00 s and taken by a frame,
   * then a hit at `at`, 2.00 s, whose reading arrives at `arrives`. The hand is at 1.99 s;
   * `mark` says when its mark gets there: 'before' the hit's reading, 'after' it and before
   * the frame, or not at all. What comes back is the three things a hit is counted by.
   */
  const worker = ({ mark, room = true, at = 2.0, arrives = 2.01 }) => {
    T = 900;
    const ear = makeWorkerEar(() => ({ overall: 0.3 }));
    const p = port();
    ear.port(p);
    p.onmessage({ data: message(0.9, 1, null, room) });
    T = 1010; p.onmessage({ data: message(1.01, 2, 1.0, room) });
    const three = () => { const f = ear.hear().features; return [f.onsets.kick, f.onsets.snare, f.beat]; };
    const first = three();
    T = arrives * 1000;
    if (mark === 'before') ear.hand(1.99);
    p.onmessage({ data: message(arrives, 3, at, room) });
    if (mark === 'after') ear.hand(1.99);
    const then = three();
    ear.close();
    return { first, then };
  };
  const near = (a, b) => a !== null && Math.abs(a - b) < 1e-6;
  /** All three hit at `t`, or none hits and all three still read the hit at `t` before it, its strength's clock (`last`) with it. */
  const hits = (r, t) => r.every((o) => o.hit && near(o.at, t));
  const holds = (r, t) => r.every((o) => !o.hit && near(o.at, t) && near(o.last, t));
  const show = (r) => ['kick', 'snare', 'beat'].map((n, i) => `${n} ${r.then[i].hit ? 'hit' : 'none'} ${r.then[i].at?.toFixed(2)}`).join(', ');
  const kept = worker({ mark: 'none' });
  check('worker: a hit with no hand near it is a kick, a snare and a beat (and so was the one before)', hits(kept.first, 1) && hits(kept.then, 2), show(kept));
  const before = worker({ mark: 'before' });
  check('worker: a marked knock is none of the three, and the frame still reads the hit before', holds(before.then, 1), show(before));
  const after = worker({ mark: 'after' });
  check('worker: a mark that comes after the knock and before the frame takes it out too', holds(after.then, 1), show(after));
  /*
    A knock is judged by when it was heard and by when it arrived, since either clock can be a
    little out. At 2.00 and 2.01 both say yes, so either half could go and nothing above would
    show it. Here only one says yes: heard a moment before the hand's own time, and arrived after
    the quarter second is up.
  */
  const early2 = ['before', 'after'].map((mark) => worker({ mark, at: 1.98 })), late2 = ['before', 'after'].map((mark) => worker({ mark, at: 2.2, arrives: 2.26 }));
  check('worker: a knock heard just before its mark is taken out by when it arrived, whichever came first', early2.every((r) => holds(r.then, 1)), early2.map(show).join('; '));
  check('worker: a knock that arrives late is taken out by when it was heard, whichever came first', late2.every((r) => holds(r.then, 1)), late2.map(show).join('; '));
  const track = worker({ mark: 'before', room: false });
  check('worker: a track\'s kick is kept however the hand moves (no microphone, no knock)', hits(track.then, 2), show(track));

  // The controls, on the reader itself: one with no marks, and one that judges only as the reading arrives, as it did.
  class OnArrival extends EarWorkletReadings { publish(p, n) { p.arrived = NaN; return super.publish(p, n); } }
  const reader = (r, late) => {
    r.receive(message(0.9, 1, null, true), 0.9, true);
    r.receive(message(2.01, 2, 2.0, true), 2.01, true);
    late?.mark(1.99);
    return r.take().onsets.kick.hit;
  };
  const h1 = new HandSounds(), h2 = new HandSounds();
  const deaf = reader(new EarWorkletReadings(null)), early = reader(new OnArrival(h1), h1), now = reader(new EarWorkletReadings(h2), h2);
  check('controls: a reader with no marks lets the knock through, and so does one that judges only on arrival when the mark is late', deaf && early && !now,
    `no marks ${deaf}, on arrival ${early}, as it is ${now}`);
  const edge = new HandSounds(); edge.mark(5);
  check('a hand covers what is heard up to a quarter second after it, and nothing before it', edge.covers(5) && edge.covers(5 + HAND_HEARD_FOR_S) && !edge.covers(5.26) && !edge.covers(4.99), `${HAND_HEARD_FOR_S} s`);

  // The Mac's ear: read on the page beside the page's marks, sent as each reading comes, so the mark must be there first.
  // The marks are the page's own (`handSounds`), which the app's call leaves to the default, so this one does too: the unmarked run goes first.
  const mac = (marked, room) => {
    T = 900;
    const out = [];
    const ear = makeMacEar((m) => out.push(m), () => T, () => 0);
    const p = port();
    ear.port(p);
    ear.page({ type: 'ear', at: T, bands: { overall: 0.3 }, reading: null });
    p.onmessage({ data: message(0.9, 1, null, room) });
    T = 2010;
    if (marked) handSounds.mark(1.99);
    p.onmessage({ data: message(2.01, 2, 2.0, room) });
    ear.close();
    const r = out.at(-1)?.reading, three = [r?.onsets.kick.hit, r?.onsets.snare.hit, r?.beat?.hit];
    return { n: out.length, hit: three.every(Boolean), some: three.some(Boolean) };
  };
  const m0 = mac(false, true), m1 = mac(true, true), m2 = mac(true, false);
  check('Mac: a room\'s readings go to the helper as a track\'s do, a hit kept and a marked knock taken out of the kick, the snare and the beat',
    m0.n === 2 && m0.hit && m1.n === 2 && !m1.some && m2.n === 2 && m2.hit, `sent ${m0.n}, ${m1.n}, ${m2.n}; kick ${m0.hit}, knock ${m1.some}, a track's ${m2.hit}`);
}

// ------------------------------------------------------------ 5. every reading
console.log('\n5. every reading, or the meters\' ten a second');
{
  const { view, publish } = createEarView();
  const readers = new Set();
  const onReading = (fn) => { readers.add(fn); return () => readers.delete(fn); };
  let all = 0, ten = 0;
  const stopAll = earNews(view, onReading, () => all++, true);
  const stopTen = earNews(view, onReading, () => ten++);
  // One second of an ear at 60 readings, the view told every sixth, as useAudioAnalyzer does.
  for (let i = 0; i < 60; i++) { const a = { overall: i }; for (const fn of readers) fn(a); if (i % 6 === 0) publish(a); }
  check('a plate that asks for every reading hears 60 of 60, each once; one that does not hears the view\'s 10', all === 60 && ten === 10, `${all} and ${ten}`);
  publish(null);
  check('the ear\'s stop, which is no reading, reaches both', all === 61 && ten === 11, `${all} and ${ten}`);
  stopAll(); stopTen();
  publish({ overall: 1 }); publish(null);
  check('let go of, neither hears more', readers.size === 0 && all === 61 && ten === 11, `${readers.size} left listening`);
  // Four links carry the ask from the plate to the ear, and any one of them dropped it back to ten a second.
  const links = [...missing('src/components/LiquidVisualizer.tsx', 'const inWorker = useState(() => engineInWorker(draft))[0];', 'everyReading: inWorker,'), ...missing('src/components/plateInbox.ts', 'p.heardNews?.(hearNow, p.everyReading)'),
    ...missing('src/hooks/useAudioAnalyzer.ts', 'earNews(earView.view, onReading, fn, every)')];
  const plates = code('src/App.tsx').split('heardNews={ear.news}').length - 1;
  check('the component asks for every reading only when its engine is in a worker, and the ask reaches the ear from both plates', links.length === 0 && plates === 2, `${links.join(' | ') || 'every link there'}; ${plates} plates`);
}

// ------------------------------------------------------------ 2b. the worker reads the new screen
// Last, because it puts the worker's own window, document and clock over this process's.
console.log('\n2, on the worker\'s side. The answers turn');
{
  const p = fakePage(LAPTOP);
  Object.assign(globalThis, { window: p.win, document: p.doc, location: { href: 'https://example.test/' }, innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2, requestAnimationFrame: () => 0 });
  globalThis.localStorage = { length: 0, key: () => null, getItem: () => null };
  const opened = pageGlobals();
  // A worker opens after its page, so its clock starts later. Five seconds here: with none, a worker that never moved to the page's clock passed, and no mark would ever meet its knock.
  opened.origin -= 5000;
  const onOwn = performance.now();
  const g = installPageGlobals(opened, () => {});
  const range = window.matchMedia('(dynamic-range: high)'), gamut = window.matchMedia('(color-gamut: p3)');
  check('the worker reads the page\'s clock, five seconds on from its own', performance.now() - onOwn === 5000, `${performance.now() - onOwn} ms`);
  let rangeSaid = 0, gamutSaid = 0, asItSaid = null;
  range.addEventListener('change', () => { rangeSaid++; asItSaid = range.matches; });
  gamut.addEventListener('change', () => gamutSaid++);
  const was = probeScreen();
  p.turn({ '(dynamic-range: high)': true });
  const untold = probeScreen();
  g.media(told);
  const is = probeScreen();
  check('the real probe reads the laptop at the open and the projector after the word', !was.dynamicHigh && was.gamutP3 && is.dynamicHigh && is.gamutP3,
    `high range ${was.dynamicHigh} → ${is.dynamicHigh}, P3 ${was.gamutP3} → ${is.gamutP3}`);
  check('the list that changed says so, once and with its new answer, and the one that did not says nothing', rangeSaid === 1 && gamutSaid === 0 && asItSaid === true && range.matches, `range ${rangeSaid}, gamut ${gamutSaid}`);
  g.media({ ...told });
  check('the same answers told again wake nobody', rangeSaid === 1 && gamutSaid === 0, `range ${rangeSaid}, gamut ${gamutSaid}`);
  check('control: the page\'s screen changed and no word sent, as it was before, the worker still reads the laptop', !untold.dynamicHigh, `high range ${untold.dynamicHigh}`);
}

console.log(fails ? `\n${fails} FAILED` : '\nseamwords: all ok');
process.exit(fails ? 1 : 0);
