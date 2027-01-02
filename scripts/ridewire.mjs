/**
 * npm run ridewire — the fader's ride leaves the page where the fader moved
 * (PLAN 50d-5b-1; src/components/plateRide.ts, src/lib/ride.ts `news`).
 *
 * A plate in a worker, or in the Mac app's helper, is sent the ride as a
 * `settings` message with `source: 'ride'`. Until 50d-5b-1 that message left
 * on the page's next animation frame. This run holds the three things that
 * cost, each beside a control that is the page as it was (`old`: no news
 * from the ride, the desk's patch posted straight, and main's own per-frame
 * lines copied in to do the sending), so a line that passes on both would
 * say so:
 *
 *   1. a write is posted inside the call that made it, stamped with the
 *      hand's time; 2,000 writes on a 60 Hz page waited a mean of about 8 ms
 *      and up to 17 ms before;
 *   2. a page whose frames have stopped still sends every write (none before);
 *   3. with Input Delay, a held write is posted at the moment it comes due and
 *      not before, with no page frame; a timer that fires early posts nothing
 *      early; and Input Delay turned down in the middle of a hold lands both
 *      writes at the new, earlier time, the ride releasing by the delay as it
 *      stands;
 *   4. the desk's own `settings` patch (React's flush of the same write)
 *      cannot put a held value on the plate ahead of its time: the engine's
 *      picture is read after every message it takes, and it never shows the
 *      new value before it is due. The old sender shows it early and then
 *      steps back. The same holds between React's render and its patch, when
 *      the props already hold the new settings and the engine the old: a
 *      frame or another fader's write in that gap sends the ride laid over
 *      what the engine holds, where the page as it was laid it over the
 *      props, sent an empty overlay and stepped the plate back;
 *   5. the frame's backstop still sends what changes without a write, a new
 *      ride function is heard once and the old one no more (from the desk's
 *      next patch too, with no frame between), and a closed sender posts
 *      nothing;
 *   6. what a write now costs on the page's thread, the best of five batches
 *      against a bar of 100 µs;
 *   7. the wiring, read from the source: useWallLook hands `news` with the
 *      two rides a plate is laid by, the page's plate makes the sender and
 *      sends the desk's settings through it, and the engine's host lays the
 *      overlay the way this run's model does. The source is read with its
 *      comments taken out and its spaces folded, and whole statements are
 *      matched, so a name in a comment or a call that is made and never
 *      used does not pass;
 *   8. on the real clock, with the sender's own default timers: a held write
 *      is sent by `setTimeout` no sooner than its time, and a close calls
 *      that timer off.
 *
 * The engine here is the real inbox (`makeInbox`) under the few lines of
 * `workerHost.ts` that take a ride (copied below, and held to the source by
 * part 7), and every message crosses as JSON, the Mac helper's codec. The
 * ride is the real `SettingRide`. In parts 1 to 7 the clock and the timers
 * are stand-ins, so the times in the lines are exact; part 8 alone waits on
 * the real clock, about 50 ms.
 *
 * Not here: a fader on a real worker page or under the Mac app's door, which
 * no check can move yet (docs/plan/needs/50d-5b-1-ride-on-a-mac.md).
 */
import { readFileSync } from 'node:fs';
import { SettingRide, rideSlot } from '../src/lib/ride.ts';
import { makeRideSender, RIDE_DUES } from '../src/components/plateRide.ts';
import { makeInbox, settingsChange, settingsPatch } from '../src/engine/inbox.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';

let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

// The real clock, kept for part 6, then the stand-in the ride and the sender both read.
const realNow = performance.now.bind(performance);
let T = 0;
Object.defineProperty(globalThis.performance, 'now', { value: () => T, configurable: true, writable: true });

// Stand-in timers: `run(to)` moves the clock to each one's time and fires it. `early` fires
// a timer that much before its time, as a browser's timer sometimes does; a wait shorter
// than that is kept whole, since no timer fires before it was set.
let timers = [];
let early = 0;
let timerSeq = 0;
const later = (fn, ms) => { const t = { id: ++timerSeq, at: T + ms - (ms > early ? early : 0), fn }; timers.push(t); return t; };
const cancel = (t) => { timers = timers.filter((x) => x !== t); };
const run = (to) => {
  for (let guard = 0; guard < 100_000; guard++) {
    timers.sort((a, b) => a.at - b.at || a.id - b.id);
    const next = timers[0];
    if (!next || next.at > to) break;
    timers.shift();
    T = Math.max(T, next.at);
    next.fn();
  }
  T = to;
};

const FRAME = 1000 / 60;
const all = () => true;

/**
 * One page and one engine. `news: false` is the ride as it was handed over
 * before 50d-5b-1 (a bare function), `through: false` posts the desk's
 * settings straight to the engine as the page's `send` used to. `old: true`
 * is the whole page as it was before: the bare function, the desk's settings
 * posted straight, and in place of the sender the frame's lines the page's
 * plate had then (laid over the props' settings on every frame, sent when
 * changed), copied here because the source no longer holds them.
 */
function rig({ news = true, through = true, delay = 0, old = false } = {}) {
  if (old) { news = false; through = false; }
  timers = [];
  const ride = new SettingRide();
  let live = { ...DEFAULT_SETTINGS, inputDelay: delay, dimmer: 0.2 };
  ride.observe(live);
  const slot = rideSlot();
  let gain = 1;
  const laid = (base) => {
    const l = ride.lay(base, all, slot);
    return gain >= 1 ? l : { ...l, dimmer: l.dimmer * gain };
  };
  const lay = news ? Object.assign(laid, { news: ride.news }) : laid;

  // The engine: the real inbox under workerHost's own lines for a ride.
  const inbox = makeInbox(
    { settings: live, desk: { activeLayer: 0, activeTool: 'pour', toolAmount: 1, isAutomated: false, isActive: true }, counts: { seeds: 0, clears: 0, drains: 0 } },
    { spinVelRef: { current: [] }, renderingRef: { current: null } });
  let ridden = {};
  const over = (base) => ({ ...base, ...ridden });
  /** Every message the engine took: when, what, and the dimmer it drew from then on. */
  const log = [];
  const engine = (raw) => {
    const m = JSON.parse(JSON.stringify(raw));
    if (m.source === 'ride') {
      ridden = m.patch;
      let any = false;
      for (const _ in ridden) { any = true; break; }
      inbox.rideRef.current = any ? over : undefined;
      inbox.take({ ...m, patch: {} });
    } else inbox.take(m);
    log.push({ T, at: m.at, source: m.source, keys: Object.keys(m.patch).length, dimmer: inbox.settingsRef.current.dimmer });
  };

  let which = lay;
  let was = {};
  const before = {
    frame() {
      const next = settingsPatch(live, which(live));
      if (Object.keys(settingsPatch(was, next)).length === 0) return;
      was = next;
      engine({ type: 'settings', at: T, source: 'ride', patch: next });
    },
    desk(postIt) { postIt(); },
    close() {},
  };
  const sender = old ? before : makeRideSender({ ride: () => which, settings: () => live, post: engine, now: () => T, later, cancel });
  let sent = live;
  /*
    React's side, as App and usePlateInbox do it, in its two steps. `render`:
    the ride's flush lands in the settings and the component's props hold
    them from then on. `effect`: the patch leaves for the engine. A page
    frame or another fader's write can fall between the two, which is why
    they are apart here.
  */
  const render = (patch) => {
    const p = patch ?? ride.drain();
    if (!p) return false;
    live = { ...live, ...p };
    ride.observe(live);
    return true;
  };
  const effect = () => {
    if (sent === live) return;
    const msg = { type: 'settings', at: T, source: 'desk', ...settingsChange(sent, live) };
    sent = live;
    if (through) sender.desk(() => engine(msg));
    else engine(msg);
  };
  const react = () => { const any = render(); effect(); return any; };
  /** A setting changed at the desk by something other than the ride (the Input Delay fader's own row, a look). */
  const set = (patch) => { render(patch); effect(); };
  return {
    ride, sender, log, react, render, effect, set, lay,
    drawn: () => inbox.settingsRef.current.dimmer,
    /** What the engine draws this setting by, and what the page's half of the hand reads for it (plateWorker.ts's `view.settings`, held to the source by part 7). */
    has: (key) => inbox.settingsRef.current[key],
    page: (key) => {
      const ridden = sender.ridden();
      for (const _ in ridden) return { ...live, ...ridden }[key];
      return live[key];
    },
    props: (key) => live[key],
    rides: () => log.filter((l) => l.source === 'ride'),
    setGain: (g) => { gain = g; },
    use: (l) => { which = l; },
    slot,
  };
}

// ------------------------------------------------------------ 1. a write leaves in its own call
console.log('\n1. a write leaves the page in the call that made it');
{
  T = 10_000;
  const now = rig(), then = rig({ news: false });
  now.ride.write('dimmer', 0.5, 9_996);
  then.ride.write('dimmer', 0.5, 9_996);
  const m = now.rides()[0];
  check('a write is posted before `write` returns, and the engine draws it', now.rides().length === 1 && now.drawn() === 0.5, `${now.rides().length} message, drew ${now.drawn()}`);
  check('it is stamped where the fader moved, not when it was sent', m?.at === 9_996 && m?.T === 10_000, `at ${m?.at}, sent at ${m?.T}`);
  check('control: the old sender posts nothing until a page frame', then.rides().length === 0 && then.drawn() === 0.2, `${then.rides().length} messages, drew ${then.drawn()}`);
  T = 10_000 + FRAME;
  then.sender.frame();
  const o = then.rides()[0];
  check('control: the frame then sends it, stamped with the frame', then.rides().length === 1 && o?.at === T && then.drawn() === 0.5, `at ${o?.at?.toFixed(1)}`);

  // 2,000 positions of a fader about 4 ms apart on a 60 Hz page. Each write's wait is from
  // the write to the first message that carries it or a newer position.
  const N = 2000;
  const wait = (r) => {
    const times = [];
    let seed = 12345;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let t = 20_000, frames = Math.ceil(t / FRAME);
    const before = r.rides().length;
    for (let i = 0; i < N; i++) {
      t += 1 + rand() * 6;
      while (frames * FRAME <= t) { T = frames * FRAME; r.sender.frame(); frames++; }
      T = t;
      r.ride.write('dimmer', 0.3 + (i + 1) / (N * 4), t);
      times.push(t);
    }
    T = frames * FRAME; r.sender.frame();
    const posts = r.rides().slice(before);
    // Which write a message carries, by its value.
    const index = (d) => Math.round((d - 0.3) * N * 4) - 1;
    let sum = 0, max = 0, p = 0;
    for (let i = 0; i < N; i++) {
      while (p < posts.length && index(posts[p].dimmer) < i) p++;
      const w = posts[p].T - times[i];
      sum += w; if (w > max) max = w;
    }
    return { posted: posts.length, mean: sum / N, max };
  };
  const a = wait(now), b = wait(then);
  console.log(`     ${N} writes: now ${a.posted} messages, wait mean ${a.mean.toFixed(2)} ms max ${a.max.toFixed(2)} ms; before ${b.posted} messages, wait mean ${b.mean.toFixed(2)} ms max ${b.max.toFixed(2)} ms`);
  check(`every one of ${N} writes is posted, with no wait`, a.posted === N && a.max === 0, `${a.posted} posted, max wait ${a.max} ms`);
  check('control: the old sender made a write wait about half a frame, up to a whole one', b.mean > FRAME / 2 - 2 && b.mean < FRAME / 2 + 2 && b.max > FRAME - 2 && b.max <= FRAME + 0.001, `mean ${b.mean.toFixed(2)} ms, max ${b.max.toFixed(2)} ms`);
}

// ------------------------------------------------------------ 2. a page whose frames stopped
console.log('\n2. a page whose frames have stopped');
{
  T = 100_000;
  const now = rig(), then = rig({ news: false });
  for (let i = 1; i <= 25; i++) {
    T += 40;
    now.ride.write('dimmer', 0.2 + i / 100, T);
    then.ride.write('dimmer', 0.2 + i / 100, T);
  }
  run(T + 5_000);
  check('25 of 25 writes reach the engine with no page frame at all', now.rides().length === 25 && now.drawn() === 0.45, `${now.rides().length} of 25, drew ${now.drawn()}`);
  check('control: the old sender sent 0 of 25 and the plate stood still', then.rides().length === 0 && then.drawn() === 0.2, `${then.rides().length} of 25, drew ${then.drawn()}`);
}

// ------------------------------------------------------------ 3. a held write lands at its time
console.log('\n3. Input Delay: a held write is sent when it comes due');
{
  T = 200_000;
  const now = rig({ delay: 40 }), then = rig({ delay: 40, news: false });
  now.ride.write('dimmer', 0.7, 199_990);
  then.ride.write('dimmer', 0.7, 199_990);
  check('nothing is sent while the write is held', now.log.length === 0 && now.drawn() === 0.2, `${now.log.length} messages`);
  run(200_029.9);
  check('a tenth of a millisecond before it is due the plate still draws the old value', now.drawn() === 0.2, `drew ${now.drawn()}`);
  run(200_030);
  const m = now.rides()[0];
  check('at its time it is sent, with no page frame, stamped with that time', now.drawn() === 0.7 && m?.T === 200_030 && m?.at === 200_030, `drew ${now.drawn()}, sent at ${m?.T}, at ${m?.at}`);
  run(200_500);
  check('control: the old sender never lands it on a page with no frames', then.drawn() === 0.2 && then.log.length === 0);
  check('one message in all, and no timer left behind', now.log.length === 1 && timers.length === 0, `${now.log.length} messages, ${timers.length} timers`);

  // A timer that fires 0.4 ms early: the ride lets nothing go before its time.
  early = 0.4;
  T = 210_000;
  const e = rig({ delay: 40 });
  e.ride.write('dimmer', 0.6, 210_000);
  run(210_039.9);
  const none = e.log.length;
  run(210_040);
  early = 0;
  check('a timer that fires early sends nothing early and lands on time all the same', none === 0 && e.drawn() === 0.6 && e.rides()[0]?.T === 210_040, `${none} early, landed at ${e.rides()[0]?.T}`);

  // A ride of 30 held positions 5 ms apart: each lands at its own time.
  T = 220_000;
  const r = rig({ delay: 40 });
  for (let i = 1; i <= 30; i++) { run(220_000 + i * 5); r.ride.write('dimmer', 0.2 + i / 100, T); }
  run(221_000);
  const late = r.rides().map((l, i) => l.T - (220_000 + (i + 1) * 5));
  check('30 held positions each land 40 ms after the hand, in order', r.rides().length === 30 && late.every((d) => Math.abs(d - 40) < 1e-6) && r.drawn() === 0.5, `${r.rides().length} landed, lags ${Math.min(...late).toFixed(2)}..${Math.max(...late).toFixed(2)} ms`);

  // More held writes than the list keeps: none is lost, the last still lands on its time.
  T = 230_000;
  const flood = rig({ delay: 200 });
  const many = RIDE_DUES + 88;
  for (let i = 1; i <= many; i++) { run(230_000 + i * 0.1); flood.ride.write('dimmer', 0.2 + i / 10_000, T); }
  const lastDue = T + 200;
  run(lastDue);
  check(`${many} held writes (the list keeps ${RIDE_DUES}): the last position is on the plate at its time`, Math.abs(flood.drawn() - (0.2 + many / 10_000)) < 1e-9 && timers.length === 0, `drew ${flood.drawn()}`);

  // Input Delay turned down while a write is held: the next write's time is earlier than
  // the one the timer is set for, so the timer is set again for the earlier one, and the
  // ride lets both go then (it holds by the delay as it stands, not as it stood).
  T = 240_000;
  const down = rig({ delay: 200 });
  down.ride.write('dimmer', 0.7, 240_000);
  run(240_010);
  down.set({ inputDelay: 40 });
  run(240_020);
  down.ride.write('dimmer', 0.6, 240_020);
  run(240_059.9);
  const heldStill = down.drawn();
  run(240_060);
  const landed = down.rides().find((l) => l.dimmer === 0.6);
  run(240_500);
  check('Input Delay turned down mid-hold: the later write lands at its own, earlier time, not at the first one\'s', heldStill === 0.2 && landed?.T === 240_060 && down.drawn() === 0.6 && timers.length === 0, `drew ${heldStill} until ${landed?.T}, then ${down.drawn()}`);
}

// ------------------------------------------------------------ 4. the desk's patch cannot run ahead
console.log('\n4. Input Delay: React\'s own patch cannot put a held value on the plate early');
{
  // The hand moves at 300 000, React flushes 3 ms later, the page's frame comes at 16.7 ms,
  // the value is due at 40 ms.
  const story = (r, frames) => {
    T = 300_000;
    r.ride.write('dimmer', 0.9, 300_000);
    run(300_003);
    r.react();
    if (frames) for (let f = 1; f <= 4; f++) { run(300_000 + f * FRAME); r.sender.frame(); }
    run(300_100);
    if (frames) r.sender.frame();
    return r.log.map((l) => `${(l.T - 300_000).toFixed(1)}:${l.source}:${l.dimmer}`).join(' ');
  };
  const now = rig({ delay: 40 });
  const told = story(now, false);
  const earlyNow = now.log.filter((l) => l.T < 300_040 && l.dimmer === 0.9).length;
  console.log(`     now:    ${told}`);
  check('the engine never draws the new value before it is due, read after every message', earlyNow === 0 && now.drawn() === 0.9, `${earlyNow} early`);
  check('the held value is laid before the patch, and lands at 40 ms exactly', now.log[0]?.source === 'ride' && now.log[1]?.source === 'desk' && now.log[2]?.T === 300_040 && now.log.length === 3, told);
  const framed = rig({ delay: 40 });
  const toldFramed = story(framed, true);
  check('the same with the page\'s frames running: three messages, none early, landed at 40 ms', framed.log.filter((l) => l.T < 300_040 && l.dimmer === 0.9).length === 0 && framed.log.length === 3 && framed.log[2]?.T === 300_040 && framed.drawn() === 0.9, toldFramed);
  const then = rig({ delay: 40, old: true });
  const old = story(then, true);
  console.log(`     before: ${old}`);
  const earlyThen = then.log.filter((l) => l.T < 300_040 && l.dimmer === 0.9);
  const back = then.log.find((l) => l.T > 300_003 && l.T < 300_040 && l.dimmer === 0.2);
  check('control: the old sender draws it 37 ms early, then steps back at the page\'s frame', earlyThen.length === 1 && earlyThen[0].T === 300_003 && !!back, old);

  // No delay: the same three messages as before 50d-5b-1, and the plate never steps back.
  const plain = rig();
  T = 310_000;
  plain.ride.write('dimmer', 0.8, 310_000);
  run(310_003);
  plain.react();
  const seen = plain.log.map((l) => `${l.source}:${l.keys}:${l.dimmer}`).join(' ');
  check('no delay: the write, React\'s patch, then an empty overlay; the plate holds the new value throughout', seen === 'ride:1:0.8 desk:1:0.8 ride:0:0.8', seen);

  /*
    Between React's render and its patch. The props hold the new settings
    from the render, the engine holds the old ones until the effect's patch
    lands. A sender that lays the ride over the props finds the ridden value
    already there, calls the overlay empty and sends that, and the engine,
    still on its old settings, draws the value from before the ride until
    the patch comes: 0.8, 0.2, 0.8. The page had that on a frame in the gap
    before 50d-5b-1 (the control), and this PR's first sender had it on
    another fader's write there too. Laid over what the engine holds,
    nothing in the gap changes what the plate draws.
  */
  const gap = (r, between) => {
    T = 320_000;
    r.ride.write('dimmer', 0.8, T);
    T += 1;
    r.sender.frame();
    run(320_003);
    r.render();
    between(r);
    r.effect();
    T += FRAME;
    r.sender.frame();
    return r.log.map((l) => `${l.source}:${l.dimmer}`).join(' ');
  };
  const stepsBack = (r) => r.log.some((l, i) => i > 0 && l.dimmer !== 0.8);
  const inFrame = rig();
  const sawFrame = gap(inFrame, (r) => r.sender.frame());
  check('a page frame between the render and the patch: the plate holds the new value, and the overlay ends empty', !stepsBack(inFrame) && inFrame.drawn() === 0.8 && inFrame.log.at(-1)?.keys === 0 && inFrame.log.at(-1)?.source === 'ride', sawFrame);
  const inWrite = rig();
  const sawWrite = gap(inWrite, (r) => r.ride.write('inputDelay', 0, T));
  check('another fader\'s write between the render and the patch: the plate holds the new value', !stepsBack(inWrite) && inWrite.drawn() === 0.8, sawWrite);
  const inOld = rig({ old: true });
  const sawOld = gap(inOld, (r) => r.sender.frame());
  check('control: the page as it was steps back to the old value on a frame in that gap', sawOld === 'ride:0.8 ride:0.2 desk:0.8', sawOld);
}

// ------------------------------------------------------------ 5. the backstop, a new ride, a close
console.log('\n5. the frame\'s backstop, a new ride function, a closed sender');
{
  T = 400_000;
  const r = rig();
  r.sender.frame();
  check('a frame with nothing changed sends nothing', r.log.length === 0);
  r.setGain(0.5);
  r.sender.frame();
  check('a change with no write (a blackout\'s fade) goes on the next frame', r.rides().length === 1 && r.drawn() === 0.1, `drew ${r.drawn()}`);
  r.setGain(1);
  r.sender.frame();
  // A new function over the same ride (App's memo made again): heard once, not twice.
  const again = Object.assign((base) => r.ride.lay(base, all, r.slot), { news: r.ride.news });
  r.use(again);
  r.sender.frame();
  const before = r.rides().length;
  r.ride.write('dimmer', 0.33, T);
  check('a new ride function is heard, and the old one no longer: one write, one message', r.rides().length === before + 1 && r.drawn() === 0.33, `${r.rides().length - before} messages`);
  // Another ride altogether: the first one's writes are no longer this plate's.
  const other = new SettingRide();
  other.observe({ ...DEFAULT_SETTINGS, dimmer: 0.2 });
  const otherSlot = rideSlot();
  r.use(Object.assign((base) => other.lay(base, all, otherSlot), { news: other.news }));
  r.sender.frame();
  const mid = r.rides().length;
  other.write('dimmer', 0.44, T);
  check('a different ride is followed from the frame that hands it over', r.rides().length === mid + 1 && r.drawn() === 0.44, `drew ${r.drawn()}`);
  // A new ride handed over and the desk's patch sent before any frame: the patch's own
  // pass through the sender picks up the new ride, so its next write is heard.
  const swap = rig();
  const third = new SettingRide();
  third.observe({ ...DEFAULT_SETTINGS, dimmer: 0.2 });
  const thirdSlot = rideSlot();
  swap.use(Object.assign((base) => third.lay(base, all, thirdSlot), { news: third.news }));
  swap.sender.desk(() => {});
  third.write('dimmer', 0.55, T);
  check('a ride handed over is heard from the desk\'s next patch, with no frame between', swap.rides().length === 1 && swap.drawn() === 0.55, `${swap.rides().length} messages, drew ${swap.drawn()}`);
  const closing = rig({ delay: 40 });
  closing.ride.write('dimmer', 0.6, T);
  closing.sender.close();
  closing.ride.write('dimmer', 0.61, T);
  run(T + 1_000);
  closing.sender.frame();
  check('a closed sender posts nothing and leaves no timer', closing.log.length === 0 && timers.length === 0, `${closing.log.length} messages, ${timers.length} timers`);
  // A plate with no ride at all (a film's copy): nothing to hear, nothing sent.
  let posts = 0;
  const bare = makeRideSender({ ride: () => undefined, settings: () => DEFAULT_SETTINGS, post: () => { posts++; }, now: () => T, later, cancel });
  bare.frame();
  let passed = 0;
  bare.desk(() => { passed++; });
  check('a plate with no ride sends no overlay, and its desk patch passes straight through', posts === 0 && passed === 1);
}

/*
  50d-5e-1c: where the finger lands. The pointer's page half turns a finger's
  place on the glass into a place in the dish, and that depends on how far the
  dish is spread and on the closeup, both of which a fader or a cord can ride.
  The engine draws by the ridden value from the moment it is sent, so a page
  that placed the hand by its props' settings would put the colour beside the
  finger for as long as the ride lasted. The page's reading is the desk's
  settings with the sender's last ride laid over; it must be the engine's
  number at each step, on the write and not a frame later.
*/
{
  T = 200_000;
  const a = rig();
  const off = [], unridden = [];
  const at = (when) => {
    for (const k of ['dishSpread', 'macroZoom']) {
      if (a.page(k) !== a.has(k)) off.push(`${when}: ${k} page ${a.page(k)}, engine ${a.has(k)}`);
      if (a.props(k) !== a.has(k)) unridden.push(when);
    }
  };
  at('at rest');
  const rest = unridden.length;
  a.ride.write('dishSpread', 0.6, T); at('the spread ridden');
  T += 4; a.ride.write('macroZoom', 3, T); at('the closeup ridden too');
  const rode = a.has('dishSpread') === 0.6 && a.has('macroZoom') === 3;
  T += 4; a.render(); at('React holds them, its patch not sent');
  a.effect(); at('the patch sent');
  T += FRAME; a.sender.frame(); at('the next frame');
  a.use((base) => base); T += FRAME; a.sender.frame(); at('the ride taken away');
  check('the page places the hand by the spread and the closeup the engine draws, at every step of a ride', rode && off.length === 0, off.join('; ') || 'seven steps, both settings');
  check('control: the desk\'s settings alone (the page with no ride laid over) are not the engine\'s while the ride is ahead of them', rest === 0 && unridden.length >= 2, `differed at: ${[...new Set(unridden)].join(', ') || 'none'}`);
}

// ------------------------------------------------------------ 6. what a write costs
console.log('\n6. what a write costs on the page\'s thread');
{
  // Real time, the ride's clock still the stand-in. Every write changes the overlay, so every
  // one lays the ride over the whole settings and posts: the dearest case.
  // The best of five batches of 4,000, so one pause of the runner's does not set the figure.
  const N = 4_000, BATCHES = 5;
  const cost = (r) => {
    T = 500_000;
    for (let i = 0; i < 2_000; i++) { T += 1; r.ride.write('dimmer', 0.2 + (i % 500 + 1) / 1000, T); }
    let best = Infinity;
    for (let b = 0; b < BATCHES; b++) {
      const t0 = realNow();
      for (let i = 0; i < N; i++) { T += 1; r.ride.write('dimmer', 0.2 + (i % 500 + 1) / 1000 + (b % 2 ? 0 : 0.0001), T); }
      best = Math.min(best, (realNow() - t0) * 1000 / N);
    }
    return best;
  };
  let posts = 0;
  const quiet = (news) => {
    const ride = new SettingRide();
    const live = { ...DEFAULT_SETTINGS, dimmer: 0.2 };
    ride.observe(live);
    const slot = rideSlot();
    const laid = (base) => ride.lay(base, all, slot);
    const sender = makeRideSender({ ride: () => (news ? Object.assign(laid, { news: ride.news }) : laid), settings: () => live, post: () => { posts++; }, now: () => T, later, cancel });
    return { ride, sender };
  };
  const withNews = cost(quiet(true));
  const sentAll = posts;
  const without = cost(quiet(false));
  const keys = Object.keys(DEFAULT_SETTINGS).length;
  console.log(`     a write with the sender listening: ${withNews.toFixed(2)} us (lays ${keys} settings and posts); with nobody listening: ${without.toFixed(3)} us`);
  check('every timed write was laid and posted', sentAll === N * BATCHES + 2_000, `${sentAll} posts`);
  // A fast fader is about 1,000 writes a second, so 100 us a write would be a tenth of the
  // thread; the page frame's own lay cost the same once a frame before. Measured here at
  // about 19 us, so the bar is five times that: room for a slow runner, none for a write
  // that lays the settings several times over.
  check('a write that is sent costs under 100 us', withNews < 100, `${withNews.toFixed(2)} us`);
}

// ------------------------------------------------------------ 7. the wiring, from the source
console.log('\n7. the wiring');
{
  const src = (p) => readFileSync(p, 'utf8');
  const wall = src('src/app/useWallLook.ts');
  // The cast's view carries `news` as well since 53-13-4e: a fade laid on the ride is told there and
  // nowhere in React, and the cast feed sends on it (`npm run fadeoverlay`, `npm run castfades`).
  check('useWallLook hands `news` with the desk\'s and the wall\'s ride, the two a plate is laid by, and with the cast\'s',
    /return \{ desk: Object\.assign\(laid\.desk, \{ news: ride\.news \}\), wall: Object\.assign\(laid\.wall, \{ news: ride\.news \}\), cast: Object\.assign\(laid\.cast, \{ news: ride\.news \}\) \};/.test(wall)
    && /const laid = \{\s*desk: \(base: VisualizerSettings\) => capBlackout\(base, ride\.lay\(/.test(wall));
  // Whole statements, read with the comments taken out and the white space made one space,
  // so a line that is commented out, or stands behind an `if (false)`, is not the wiring.
  const code = (p) => src(p).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').replace(/\s+/g, ' ');
  const page = code('src/components/plateWorker.ts');
  check('the page\'s plate makes each open\'s sender from its props\' ride and settings and the settings that open carried, and keeps it for the desk\'s patches',
    page.includes('riding?.close(); const sender = riding = makeRideSender({ ride: props.ride, settings: props.settings, had: at.settings, post, now });')
    && page.includes('settings: at.settings, desk,'));
  check('the desk\'s settings go through the sender', page.includes("} if (m.type === 'settings' && riding) { riding.desk(() => post(m as ToWorker)); return true; } post(m as ToWorker);"));
  check('the page frame calls the sender\'s backstop, and the plate\'s stop closes it',
    page.includes('const rideFrame = () => { frame = requestAnimationFrame(rideFrame); pictures.pump(); sender.frame(); }; frame = requestAnimationFrame(rideFrame);')
    && page.includes('cancelAnimationFrame(frame); sender.close(); if (riding === sender) riding = null;'));
  check('the pointer\'s page half reads the settings with the ride laid over, as this run\'s model does (50d-5e-1c)',
    page.includes('settings: () => { const base = props.settings(); const ridden = riding?.ridden(); for (const _ in ridden) return { ...base, ...ridden }; return base; },'));
  check('the page\'s plate no longer lays the ride itself', !/settingsPatch\(/.test(page) && !/source: 'ride'/.test(page));
  const viz = code('src/components/LiquidVisualizer.tsx');
  check('the component hands the plate its ride prop as it is (the function and its `news`)', /ride: \(\) => propsRef\.current!\.ride/.test(viz));
  const host = code('src/engine/workerHost.ts');
  check('the engine\'s host takes a ride as this run\'s model does: the overlay replaced whole, laid over the settings',
    host.includes("case 'settings': { if (m.source === 'ride') { ridden = m.patch; let any = false; for (const _ in ridden) { any = true; break; } inbox.rideRef.current = any ? ride : undefined; inbox.take({ ...m, patch: {} }); return; }")
    && host.includes('const ride = (base: VisualizerSettings) => ({ ...base, ...ridden });'));
  const ride = code('src/lib/ride.ts');
  check('the ride tells its listeners after the shadow holds the value', /this\.shadow\.set\(key, value\); this\.version\+\+; for \(const tell of this\.heard\) tell\(started, due\);/.test(ride));
}

// ------------------------------------------------------------ 8. the sender's own timers
console.log('\n8. on the real clock, with the timers the sender makes for itself');
{
  // Everything above hands the sender stand-in timers. Here it gets none, so the ones it
  // falls back to are the ones a page runs on, and the clock is the real one. The bars are
  // wide (a loaded runner's timer can be tens of milliseconds late); what they hold is that
  // the fallback counts in milliseconds, fires, and is really called off by a close.
  Object.defineProperty(globalThis.performance, 'now', { value: realNow, configurable: true, writable: true });
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  const waiting = () => process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
  const make = () => {
    const ride = new SettingRide();
    const live = { ...DEFAULT_SETTINGS, inputDelay: 40, dimmer: 0.2 };
    ride.observe(live);
    const slot = rideSlot();
    const posts = [];
    const lay = Object.assign((base) => ride.lay(base, all, slot), { news: ride.news });
    const sender = makeRideSender({ ride: () => lay, settings: () => live, post: (m) => posts.push({ t: realNow(), m }), now: realNow });
    sender.frame();
    return { ride, sender, posts };
  };
  const a = make();
  const t0 = realNow();
  a.ride.write('dimmer', 0.7, t0);
  await sleep(300);
  const took = a.posts[0] ? a.posts[0].t - t0 : NaN;
  check('a write held 40 ms is sent by the sender\'s own timer, no sooner than 40 ms and within 250 ms', a.posts.length === 1 && a.posts[0].m.patch.dimmer === 0.7 && took >= 40 && took < 250, `${a.posts.length} message after ${took.toFixed(1)} ms`);
  a.sender.close();
  const idle = waiting();
  const b = make();
  b.ride.write('dimmer', 0.7, realNow());
  const armed = waiting();
  b.sender.close();
  const after = waiting();
  await sleep(120);
  check('a close calls the real timer off: one waiting while the write is held, none after, nothing sent', armed === idle + 1 && after === idle && b.posts.length === 0, `${armed - idle} waiting, ${after - idle} after the close, ${b.posts.length} messages`);
}

console.log(fails ? `\n${fails} FAILED` : '\nridewire: all ok');
process.exit(fails ? 1 : 0);
