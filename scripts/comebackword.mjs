/**
 * Does the corner chip say "recovered" only when the plate came back? (PLAN 55-20c)
 *
 *   npm run comebackword [-- --owed=on,off]     (node, no GPU and no browser; under a second)
 *
 * What goes wrong. When the GPU has gone three times in a minute the chip
 * says "The plate stopped", and turns to the comeback's words once the log
 * has a line that says the plate came back (`cameBackAfter`, crashLog.ts).
 * It takes any line from `recovery` for one. The engine writes two others
 * under that name, when the stand-by card goes on the stream and when it
 * comes off (`standBy`, engine/start.ts), and it writes them when the stream
 * has made the switch, which takes as long as it takes: the first card of a
 * show has a picture to load and a clip to encode. A GPU that goes again
 * inside that wait stops the plate, and then the stand-by line lands after
 * the stop. The chip reads it and tells the performer that the show is back,
 * over a dark plate.
 *
 * What is run is the engine's own `startDevice` on a made GPU and clock
 * (madegpu.mjs), with a stream's stand-by switch that answers when it is
 * told to. Nothing here writes a log line for the engine but the heartbeat's,
 * which lives in another file (engine/heartbeat) and is only read back.
 *
 *   `on`   the card goes on after the plate has stopped for good;
 *   `off`  the card comes off after a device that held was lost, twice more.
 *
 * Round them, all true today, what a fix could break:
 *   the real comeback, a new device with the look laid on it, still counts,
 *   and so does the heartbeat's "frames resumed";
 *   the stand-by lines stay in the report: they say what the audience saw,
 *   so taking them out of the log is not the fix;
 *   and a comeback already told is not taken back by the card coming off.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { madeGpu, madeRefs } from './madegpu.mjs';
const made = madeGpu();
const { startDevice } = await import('../src/engine/start.ts');
const { makeGpuState } = await import('../src/engine/gpuState.ts');
const { makeLiquidRing, RING_TRIES } = await import('../src/engine/liquidRing.ts');
const { handStandby } = await import('../src/lib/standbyHand.ts');
const crashLog = await import('../src/lib/crashLog.ts');

const IDS = ['on', 'off'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
const quiet = ['log', 'warn', 'error', 'info'].map((k) => [k, console[k]]);
const say = console.log.bind(console);
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; say(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, the stand-by line read as a comeback. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; say(` owed  ${name} — ${detail}`);
};
process.on('unhandledRejection', () => {});   // the made device's own, as in gpuladder.mjs

/** The stream's switch: the card is on or off at once, and the word that it is waits for `answer`. */
let card = false, pending = [];
handStandby({ on: () => card, set: (on) => new Promise((done) => { pending.push(() => { card = on; done(); }); }) });
const answer = async () => { for (const p of pending.splice(0)) p(); await made.settle(); };

const canvas = { width: 640, height: 360, clientWidth: 640, clientHeight: 360, getContext: () => made.anything(), addEventListener: () => {} };
let gpu, r;
const mount = () => {
  if (gpu) { gpu.cancelled = true; clearTimeout(gpu.retryTimer); clearTimeout(gpu.healthyTimer); }
  gpu = makeGpuState();
  startDevice(canvas, gpu, r);
};
/** A show with its plate up, the log empty and no loss counted against it. */
async function open() {
  await made.runTo(made.now() + 100_000);      // past the minute the losses are counted over
  made.refuse(false); card = false; pending = [];
  crashLog.clear();
  r = madeRefs(made.anything, makeLiquidRing);
  r.tellDevice = (w) => { if (w.type === 'rebuild') mount(); };
  mount();
  await up();
}
async function up() {
  for (let i = 0; i < 100 && !gpu.stage; i++) await made.runTo(made.now() + 100);
  if (!gpu.stage) throw new Error('the made GPU never came up');
}
/** The tries of the liquid ring run out, as three lays that did not live would leave them (liquidRing.ts). */
const triesOut = () => { r.liquidRingRef.current.back = RING_TRIES; };
/** Under any name: the fix may well be a source of the card's own. */
const lines = () => crashLog.entries().map((e) => e.msg);
const cardLine = (word) => lines().filter((m) => m.startsWith('the stand-by card') && m.includes(word)).length;
const deviceLine = () => lines().filter((m) => m.startsWith('a new device')).length;
const told = () => { const f = crashLog.lastFatal(); return f ? crashLog.cameBackAfter(f) : null; };
const words = (b) => (b === null ? 'no stop in the log' : b ? 'the chip says it recovered' : 'the chip says it stopped');

const seen = {};
for (const [k] of quiet) console[k] = () => {};
try {
  // ── The card goes on after the stop ──
  await open();
  triesOut();
  await made.crash(); await up();            // the first loss: a new device, the tries out, the card asked for
  const asked = pending.length;
  await made.runTo(made.now() + 1000);
  await made.crash(); await up();            // the second
  await made.runTo(made.now() + 1000);
  made.refuse(true);
  await made.crash();                        // the third in a minute: a stop, and the GPU says no
  await made.runTo(made.now() + 3000);
  seen.on = { asked, stopped: told(), up: !!gpu.stage };
  await answer();                            // the stream has its card now
  Object.assign(seen.on, { after: told(), upAfter: !!gpu.stage, card: cardLine('on the stream') });
  made.refuse(false);
  const before = deviceLine();
  await up(); await made.settle();
  Object.assign(seen.on, { back: told(), real: deviceLine() - before });
  await made.runTo(made.now() + 6000);       // five seconds held: the card is asked off
  await answer();
  Object.assign(seen.on, { held: told(), offLine: cardLine('off') });

  // ── The card comes off after the stop ──
  await open();
  triesOut();
  await made.crash(); await up(); await answer();
  await made.runTo(made.now() + 6000);       // held: the card is asked off, and the stream takes its time
  const askedOff = pending.length;
  await made.crash(); await up();
  await made.runTo(made.now() + 1000);
  made.refuse(true);
  await made.crash();
  await made.runTo(made.now() + 1000);
  seen.off = { asked: askedOff, stopped: told(), up: !!gpu.stage };
  await answer();
  Object.assign(seen.off, { after: told(), upAfter: !!gpu.stage, card: cardLine('off') });

  // ── The heartbeat's word ──
  crashLog.record('info', 'heartbeat', 'frames resumed after 4 s');
  seen.beat = told();
  gpu.cancelled = true;
} finally { for (const [k, f] of quiet) console[k] = f; }

const { on, off } = seen;
check('control: with the tries out the engine asks for the card once, and once more to take it off', on.asked === 1 && off.asked === 1, `asked on ${on.asked}, off ${off.asked}`);
check('control: three losses in a minute with the GPU gone are a stop, and the chip says so before the card has moved', on.stopped === false && off.stopped === false && !on.up && !off.up, `${words(on.stopped)}; ${words(off.stopped)}`);
const down = (s) => s.stopped === false && !s.upAfter && s.card === 1;
owing('on', 'the stand-by card going on over a stopped plate is not a comeback (55-20c)', down(on) && on.after === false, `no device, the card's line written: ${words(on.after)}`, down(on) && on.after === true);
owing('off', 'the stand-by card coming off over a stopped plate is not a comeback (55-20c)', down(off) && off.after === false, `no device, the card's line written: ${words(off.after)}`, down(off) && off.after === true);
check('the stand-by lines are both in the report', on.card === 1 && on.offLine === 1 && off.card === 1, `on ${on.card}, off ${on.offLine} and ${off.card}`);
check('a new device with the look laid on it is a comeback, and the card coming off after it does not take that back', on.real === 1 && on.back === true && on.held === true, `${words(on.back)}; five seconds on, ${words(on.held)}`);
check('so is the heartbeat finding frames again', seen.beat === true, words(seen.beat));

say(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
