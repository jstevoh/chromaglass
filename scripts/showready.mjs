#!/usr/bin/env node
/**
 * "Ready for the show" (PLAN 54r-6), measured with known answers: the list
 * the desk's Ready panel and the phone's Ready card both draw
 * (src/lib/show/showReady.ts) is given a show night whose state is known, and what
 * it says is compared with what is so.
 *
 *   npm run showready
 *
 * What a go or no-go must not get wrong is narrow. It may not say "Ready"
 * over a fault (the test pattern still on the wall, a deaf ear, a projector
 * found and unused), it may not say "Not ready" over a show that is fine (no
 * controller, a mirrored screen, a quiet room before the band), and it may
 * not say either before it has read. So this asks six things:
 *
 *   1. a good night reads ready: the Mac app, hearing the room, on the
 *      projector full screen, a controller in, the plate at speed, is
 *      `ready` with every line `ok`, in a browser as well as in the app;
 *   2. one fault, one line: each fault below, put into that good night
 *      alone, turns exactly the line that owns it to the state named and
 *      leaves the other six `ok`, and the verdict follows the worst line.
 *      This is the half that fails when a rule is taken out of showReady.ts,
 *      and the half that fails when a rule leaks into a neighbour's line;
 *   3. the order of the rules inside a line: an unplugged input outranks a
 *      deaf ear, a deaf ear outranks made-up sound, the test pattern
 *      outranks Identify, a projector switched off is not "found and unused";
 *   4. not read is never ready: every reading the page has not reported is
 *      `unknown`, the verdict is `look`, and the headline does not say Ready;
 *   5. `soundMoving`'s rule on levels whose answer is known: zeros, one
 *      stuck value, a jittering floor, music, and too few readings to say;
 *   6. `readyCache`'s count of the kept files against the host's manifest:
 *      every file kept, one short, a cache of an older version, no cache yet,
 *      no manifest (the network already down), and an address that keeps none.
 *
 * What this cannot see: whether the readings the app publishes are true on a
 * real Mac with a real projector (the page's `fills`, the engine's status
 * while the Metal plate draws). That is a reading on the show rig, named in
 * docs/plan/needs/54r-6-ready-on-the-rig.md. What it does hold is that, given
 * true readings, the verdict is the right one.
 */
import { showReady, soundMoving, readyCache, READY_SOUND_READS, READY_SLOW_STEPS } from '../src/lib/show/showReady.ts';

let passed = 0, failed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

const IDS = ['sound', 'projector', 'card', 'awake', 'cache', 'midi', 'gpu'];

/** A good show night in the Mac app. Each call is a fresh copy, so a case can change one thing. */
const night = () => ({
  app: true,
  sound: { source: 'microphone', words: 'Mic (Volt 2)', deaf: false, lost: null, moving: true },
  cast: { screen: 'Nebula X1', permission: 'granted', mode: 'auto', casting: true },
  fills: true,
  wall: { test: false, identifying: false },
  wake: null,
  cache: { kind: 'own' },
  midi: { supported: true, on: true, open: true, error: null, inputs: ['APC40 mkII'], input: 'all', chosenGone: false },
  engine: { engine: 'webgpu', grid: 512, steppedDown: false, gpuUnavailable: false, frameMs: 16.7, stepsPerSec: 60, stepRate: 60 },
});
/** The same night in a browser tab: the wake lock and the service worker's cache stand where the app stood. */
const browserNight = () => ({ ...night(), app: false, wake: { supported: true, held: true }, cache: { kind: 'kept', have: 212, of: 212 } });

const states = (r) => Object.fromEntries(r.lines.map(l => [l.id, l.state]));
const line = (r, id) => r.lines.find(l => l.id === id);

// ── 1. A good night reads ready ──────────────────────────────────────
for (const [name, make] of [['in the Mac app', night], ['in a browser tab', browserNight]]) {
  const r = showReady(make());
  check(`a good night ${name} is ready`, r.verdict === 'ready' && r.headline === 'Ready for the show.', `${r.verdict}: ${r.headline}`);
  check(`…with all seven lines ok, in the load-in's order`, r.lines.map(l => l.id).join() === IDS.join() && r.lines.every(l => l.state === 'ok'), JSON.stringify(states(r)));
  check(`…and nothing to fix on an ok line`, r.lines.every(l => l.fix === undefined), r.lines.filter(l => l.fix).map(l => l.id).join());
  check(`…and counts of zero`, r.fails === 0 && r.warns === 0 && r.unknowns === 0, `${r.fails}/${r.warns}/${r.unknowns}`);
}
check('the app\'s line says who keeps the screen awake', /app keeps the screen awake/.test(line(showReady(night()), 'awake').says), line(showReady(night()), 'awake').says);
check('the plate\'s line names its rung', /512² at 60 frames a second/.test(line(showReady(night()), 'gpu').says), line(showReady(night()), 'gpu').says);
check('the browser\'s cache line counts the files', /All 212 files kept/.test(line(showReady(browserNight()), 'cache').says), line(showReady(browserNight()), 'cache').says);

// ── 2. One fault, one line ───────────────────────────────────────────
/**
 * [what is wrong, the base night, the change, the line that owns it, the state it must read, a word its sentence must hold,
 * a word what-to-do must hold, or null where there is nothing to press].
 * The word is there so a case cannot pass on the right state reached by the wrong rule. The last one was added after
 * the skeptic's pass: "something to do" was held only to a length, so the projector's line could have told the
 * operator to pick an input in Sound and stayed green.
 */
const FAULTS = [
  ['the input was unplugged', night, s => { s.sound.lost = 'Volt 2'; }, 'sound', 'fail', /Volt 2 was unplugged/, /Plug it back in/],
  ['the ear is deaf', night, s => { s.sound.deaf = true; }, 'sound', 'fail', /nothing is arriving/, /Click the page once/],
  ['no sound is chosen', night, s => { s.sound.source = 'none'; s.sound.words = 'silent'; }, 'sound', 'warn', /No sound is chosen/, /^Pick the input in Sound/],
  ['the drone is playing', night, s => { s.sound.source = 'drone'; s.sound.words = 'A drone'; }, 'sound', 'warn', /not the room/, /Pick the room's input/],
  ['the band in a box is playing', night, s => { s.sound.source = 'simulated'; s.sound.words = 'A band in a box'; }, 'sound', 'warn', /not the room/, /Pick the room's input/],
  ['the room is silent right now', night, s => { s.sound.moving = false; }, 'sound', 'warn', /silent right now/, /Make a sound/],
  ['the levels have not been read', night, s => { s.sound.moving = null; }, 'sound', 'unknown', /listening/, null],

  ['the projector was found and is not used', night, s => { s.cast.casting = false; }, 'projector', 'fail', /Found Nebula X1/, /^Press Wall\.$/],
  ['the wall window has its title bar', night, s => { s.fills = false; }, 'projector', 'warn', /not full screen/, /Make it full screen/],
  ['no second screen is plugged in', night, s => { s.cast.casting = false; s.cast.screen = null; }, 'projector', 'warn', /No second screen/, /Plug the projector in/],
  ['the browser refused the screens', night, s => { s.cast.casting = false; s.cast.screen = null; s.cast.permission = 'denied'; }, 'projector', 'fail', /refused/, /Allow window management/],
  ['the screens were never asked for', night, s => { s.cast.casting = false; s.cast.screen = null; s.cast.permission = 'prompt'; }, 'projector', 'warn', /not looked/, /Press Wall once/],
  // The three below are orderings a single fault cannot see: off is the operator's own
  // choice and must not be called a refusal; a window with no screen's name can still
  // show its title bar.
  ['the projector is switched off and the screens were refused', night, s => { s.cast.casting = false; s.cast.mode = 'off'; s.cast.screen = null; s.cast.permission = 'denied'; }, 'projector', 'warn', /switched off in the app/, null],
  ['an unnamed wall window has its title bar', night, s => { s.cast.screen = null; s.fills = false; }, 'projector', 'warn', /show's window is open, but not full screen/, /Make it full screen/],
  ['the projector hook has not run', night, s => { s.cast = null; }, 'projector', 'unknown', /Not read/, null],

  ['the test pattern is still up', night, s => { s.wall.test = true; }, 'card', 'fail', /test pattern/, /Switch to Live/],
  ['Identify is showing', night, s => { s.wall.identifying = true; }, 'card', 'warn', /Identify/, null],
  ['the wall has not been read', night, s => { s.wall = null; }, 'card', 'unknown', /Not read/, null],

  ['this address cannot hold a wake lock', browserNight, s => { s.wake = { supported: false, held: false }; }, 'awake', 'fail', /cannot keep the screen awake/, /Turn off sleep/],
  ['the wake lock is not held', browserNight, s => { s.wake.held = false; }, 'awake', 'warn', /not being kept awake/, /Start the plate/],
  ['the wake lock has not been read', browserNight, s => { s.wake = null; }, 'awake', 'unknown', /Not read/, null],

  ['half the files are kept', browserNight, s => { s.cache = { kind: 'kept', have: 100, of: 212 }; }, 'cache', 'warn', /100 of 212/, /Stay on the network/],
  ['one file short', browserNight, s => { s.cache = { kind: 'kept', have: 211, of: 212 }; }, 'cache', 'warn', /211 of 212/, /Stay on the network/],
  ['an empty manifest', browserNight, s => { s.cache = { kind: 'kept', have: 0, of: 0 }; }, 'cache', 'warn', /0 of 0/, /Stay on the network/],
  ['files are kept and the list cannot be fetched', browserNight, s => { s.cache = { kind: 'unlisted', have: 212 }; }, 'cache', 'warn', /212 files kept; the network is down/, /Go back on the network/],
  ['this address keeps no copy', browserNight, s => { s.cache = { kind: 'none', why: 'this address is not https' }; }, 'cache', 'warn', /not https/, /Keep the network up/],
  ['the files are still being counted', browserNight, s => { s.cache = null; }, 'cache', 'unknown', /Counting/, null],

  ['MIDI failed to open', night, s => { s.midi.error = 'SecurityError'; s.midi.open = false; }, 'midi', 'fail', /SecurityError/, /Switch MIDI off and on/],
  ['the chosen controller is unplugged', night, s => { s.midi.chosenGone = true; }, 'midi', 'fail', /chosen controller is not plugged in/, /choose All devices/],
  // The chosen controller was the only one: the list is empty and the fault is still "the one you chose is gone", not "none found".
  ['the chosen controller was the only one and is unplugged', night, s => { s.midi.chosenGone = true; s.midi.inputs = []; }, 'midi', 'fail', /chosen controller is not plugged in/, /choose All devices/],
  ['MIDI reports an error while it reads open', night, s => { s.midi.error = 'InvalidStateError'; }, 'midi', 'fail', /InvalidStateError/, /Switch MIDI off and on/],
  ['no controller is plugged in', night, s => { s.midi.inputs = []; }, 'midi', 'warn', /No controller/, /^Plug it in: it is picked up/],
  ['MIDI is switched off', night, s => { s.midi.on = false; s.midi.open = false; }, 'midi', 'warn', /switched off/, /Switch it on under MIDI/],
  ['the browser has no MIDI', night, s => { s.midi.supported = false; s.midi.on = false; s.midi.open = false; }, 'midi', 'warn', /no MIDI/, /Use the Mac app or Chrome/],
  ['MIDI is still opening', night, s => { s.midi.open = false; }, 'midi', 'unknown', /Opening/, null],
  ['MIDI has not been read', night, s => { s.midi = null; }, 'midi', 'unknown', /Not read/, null],

  ['the GPU cannot run the plate', night, s => { s.engine.engine = 'none'; s.engine.gpuUnavailable = true; }, 'gpu', 'fail', /cannot run the plate/, /Play from another machine/],
  ['the device was lost', night, s => { s.engine.engine = 'none'; }, 'gpu', 'fail', /no engine/, /Reload the app/],
  ['the liquid runs slow', night, s => { s.engine.stepsPerSec = 30; }, 'gpu', 'warn', /50% speed/, /lighter look/],
  ['the governor stepped down', night, s => { s.engine.steppedDown = true; s.engine.grid = 384; }, 'gpu', 'warn', /384².*stepped down/, null],
  ['the plate has not reported', night, s => { s.engine = null; }, 'gpu', 'unknown', /not reported/, null],
];
const WORST = { fail: 'not-ready', warn: 'look', unknown: 'look' };
const seen = new Map();
for (const [what, base, change, id, state, word, press] of FAULTS) {
  const s = base();
  change(s);
  const r = showReady(s);
  const l = line(r, id);
  const others = r.lines.filter(x => x.id !== id && x.state !== 'ok').map(x => `${x.id}:${x.state}`);
  check(`${what}: ${id} reads ${state}`, l.state === state && word.test(l.says), `${l.state}: ${l.says}`);
  check(`…the other six stay ok and the verdict is ${WORST[state]}`, others.length === 0 && r.verdict === WORST[state], `${others.join()} ${r.verdict}: ${r.headline}`);
  check(`…and the headline does not say Ready for the show`, r.headline !== 'Ready for the show.' && (state !== 'fail' || /^Not ready: 1 thing to fix\.$/.test(r.headline)), r.headline);
  check(`…and what to do is ${press ? `"${press.source.replace(/[\\^$]/g, '')}"` : 'nothing: there is nothing to press'}`, press ? typeof l.fix === 'string' && press.test(l.fix) : l.fix === undefined, l.fix ?? '(none)');
  seen.set(id, (seen.get(id) ?? new Set()).add(state));
}
// Every line has a way to be wrong that is tried above, so a line that could only ever say ok is caught here, not at a show.
// The offline copy is the one line with no fault: a show with the network up plays the same without it, so the
// worst it can say is "look", and a rule that made it a fault would turn every first visit to a new address red.
for (const id of IDS) {
  const want = id === 'cache' ? 'unknown,warn' : 'fail,unknown,warn';
  const got = [...(seen.get(id) ?? [])].sort().join();
  check(`${id} is tried as ${want.replaceAll(',', ', ')}`, got === want, got);
}

// ── 3. The order of the rules inside a line ──────────────────────────
{
  const s = night(); s.sound.lost = 'Volt 2'; s.sound.deaf = true; s.sound.moving = false;
  check('an unplugged input is named before the deafness it causes', /unplugged/.test(line(showReady(s), 'sound').says), line(showReady(s), 'sound').says);
}
{
  const s = night(); s.sound.source = 'simulated'; s.sound.words = 'A band in a box'; s.sound.deaf = true;
  check('a deaf ear fails even on made-up sound', line(showReady(s), 'sound').state === 'fail', line(showReady(s), 'sound').says);
}
{
  const s = night(); s.sound.source = 'none'; s.sound.words = 'silent'; s.sound.deaf = true; s.sound.moving = false;
  check('with no sound chosen the ear is not called deaf', line(showReady(s), 'sound').state === 'warn' && /No sound is chosen/.test(line(showReady(s), 'sound').says), line(showReady(s), 'sound').says);
}
{
  const s = night(); s.wall.test = true; s.wall.identifying = true;
  check('the test pattern outranks Identify', line(showReady(s), 'card').state === 'fail', line(showReady(s), 'card').says);
}
{
  // The test card and Identify are read whether or not a show window is open,
  // so the fine reading may say only that both are off. Its first wording was
  // "The wall shows the plate", which a page that had never opened a wall read
  // out in green beside "Has not looked for a projector yet".
  const s = night(); s.cast.casting = false; s.cast.mode = 'off';
  const l = line(showReady(s), 'card');
  check('with no wall up, the Wall line says the test pattern is off and claims no wall', l.state === 'ok' && /no test pattern/.test(l.says) && !/shows/.test(l.says), l.says);
}
{
  const s = night(); s.cast.casting = false; s.cast.mode = 'off';
  const l = line(showReady(s), 'projector');
  check('a projector switched off in the app is not "found and unused"', l.state === 'warn' && /switched off/.test(l.says), `${l.state}: ${l.says}`);
}
{
  const s = night(); s.fills = null;
  const l = line(showReady(s), 'projector');
  check('a window whose fill is not known is not called full screen', l.state === 'ok' && !/full screen/.test(l.says), l.says);
}
{
  const s = night(); s.cast.screen = null;
  const l = line(showReady(s), 'projector');
  check('a show window open with no screen named is still on', l.state === 'ok' && /window is open/.test(l.says), l.says);
}
{
  const s = browserNight(); s.app = true; s.wake = { supported: false, held: false };
  check('in the Mac app the browser\'s wake lock is not asked', line(showReady(s), 'awake').state === 'ok', line(showReady(s), 'awake').says);
}
{
  const s = night(); s.midi.inputs = ['APC40 mkII', 'Launchpad'];
  check('two controllers are counted', /2 controllers/.test(line(showReady(s), 'midi').says), line(showReady(s), 'midi').says);
  s.midi.input = 'Launchpad';
  check('a chosen controller is named', /Hears Launchpad/.test(line(showReady(s), 'midi').says), line(showReady(s), 'midi').says);
}
{
  // The "Solver slow" bar is the stage status's: under 95% of the steps asked for, against the rate asked, not sixty.
  const at = (stepsPerSec, stepRate) => { const s = night(); s.engine.stepsPerSec = stepsPerSec; s.engine.stepRate = stepRate; return line(showReady(s), 'gpu').state; };
  check(`the slow bar is ${READY_SLOW_STEPS} of the steps asked`, READY_SLOW_STEPS === 0.95 && at(57, 60) === 'ok' && at(56.9, 60) === 'warn', `${at(57, 60)} at 57, ${at(56.9, 60)} at 56.9`);
  check('thirty steps asked and thirty taken is on time', at(30, 30) === 'ok' && at(28, 30) === 'warn', `${at(30, 30)} at 30 of 30, ${at(28, 30)} at 28 of 30`);
  check('a plate that has taken no step yet is not called slow', at(0, 60) === 'ok', at(0, 60));
  check('a step rate of zero reads as sixty', at(50, 0) === 'warn' && at(58, 0) === 'ok', `${at(50, 0)} at 50, ${at(58, 0)} at 58`);
}
{
  const s = night(); s.engine.frameMs = 0;
  check('a frame time of zero prints no frame rate', line(showReady(s), 'gpu').says === '512².', line(showReady(s), 'gpu').says);
}

// ── 4. Not read is never ready; the worst line names the verdict ─────
{
  const s = { app: false, sound: { source: 'microphone', words: 'Mic', deaf: false, lost: null, moving: null }, cast: null, fills: null, wall: null, wake: null, cache: null, midi: null, engine: null };
  const r = showReady(s);
  check('a page that has read nothing is all unknown', r.lines.every(l => l.state === 'unknown') && r.unknowns === 7, JSON.stringify(states(r)));
  check('…its verdict is look, and it says it is still reading', r.verdict === 'look' && r.headline === 'Still reading 7 things.', `${r.verdict}: ${r.headline}`);
}
{
  const s = night(); s.wall.test = true; s.sound.deaf = true; s.midi.inputs = []; s.engine = null;
  const r = showReady(s);
  check('two faults, a warning and an unread line count as 2, 1, 1', r.fails === 2 && r.warns === 1 && r.unknowns === 1, `${r.fails}/${r.warns}/${r.unknowns}`);
  check('…and the faults name the headline', r.verdict === 'not-ready' && r.headline === 'Not ready: 2 things to fix.', r.headline);
}
{
  const s = night(); s.midi.inputs = []; s.fills = false; s.engine = null;
  const r = showReady(s);
  check('warnings lead the headline, and the unread line is still named in it', r.verdict === 'look' && r.headline === 'Ready once you have looked at 2 things; still reading 1.', r.headline);
}
{
  const s = night(); s.midi.inputs = [];
  check('one warning is one thing', showReady(s).headline === 'Ready once you have looked at 1 thing.', showReady(s).headline);
}
{
  // The sentences are read at arm's length on a phone: each is one sentence, ended, and short enough for two lines.
  const all = [night(), browserNight(), ...FAULTS.map(([, base, change]) => { const s = base(); change(s); return s; })].flatMap(s => showReady(s).lines);
  const long = all.filter(l => l.says.length > 90 || (l.fix?.length ?? 0) > 110);
  check(`all ${all.length} sentences end with a full stop`, all.every(l => /\.$/.test(l.says) && (l.fix === undefined || /\.$/.test(l.fix))), all.find(l => !/\.$/.test(l.says))?.says ?? '');
  check('none is longer than two lines on a phone (90 characters, 110 for what to do)', long.length === 0, long.map(l => `${l.id}: ${l.says.length}/${l.fix?.length ?? 0}`).join('; '));
  // The name beside each dot is what the operator reads first, so each id keeps its own: a wall fault under "Sound" would send them to the wrong place.
  const LABELS = { sound: 'Sound', projector: 'Projector', card: 'Wall', awake: 'Awake', cache: 'Offline copy', midi: 'MIDI', gpu: 'Plate' };
  check('each line carries its own name, in every case', all.every(l => l.label === LABELS[l.id]), [...new Set(all.filter(l => l.label !== LABELS[l.id]).map(l => `${l.id}: ${l.label}`))].join());
  check('a label is two words at most', all.every(l => l.label.split(' ').length <= 2 && l.label.length <= 12), [...new Set(all.map(l => l.label))].join());
}

// ── 5. soundMoving, on levels whose answer is known ──────────────────
check(`under ${READY_SOUND_READS} readings it will not say`, soundMoving([]) === null && soundMoving([0.2, 0.3, 0.1]) === null, `${soundMoving([])}, ${soundMoving([0.2, 0.3, 0.1])}`);
check('a muted input (all zeros) is not moving', soundMoving([0, 0, 0, 0, 0, 0]) === false, String(soundMoving([0, 0, 0, 0, 0, 0])));
check('a stuck analyser (one value, above zero) is not moving', soundMoving([0.31, 0.31, 0.31, 0.31]) === false, String(soundMoving([0.31, 0.31, 0.31, 0.31])));
check('a quiet room\'s jittering floor is moving', soundMoving([0.004, 0.006, 0.005, 0.004]) === true, String(soundMoving([0.004, 0.006, 0.005, 0.004])));
check('music is moving', soundMoving([0.2, 0.6, 0.4, 0.8, 0.1]) === true, String(soundMoving([0.2, 0.6, 0.4, 0.8, 0.1])));
check('one sound in a silence is moving', soundMoving([0, 0, 0, 0.3, 0, 0]) === true, String(soundMoving([0, 0, 0, 0.3, 0, 0])));
check('readings that are not numbers are passed over, not counted as sound', soundMoving([NaN, NaN, NaN, NaN]) === false && soundMoving([NaN, 0, 0, 0]) === false, `${soundMoving([NaN, NaN, NaN, NaN])}, ${soundMoving([NaN, 0, 0, 0])}`);

// ── 6. readyCache: the kept files against the host's list ────────────
{
  const files = ['/latest/', '/latest/index.html', '/latest/assets/app-1a2b.js', '/latest/assets/app-1a2b.css', '/latest/icon-192.png'];
  const manifest = { version: 'chromaglass@latest-0123456789ab', files };
  // The cache's keys are whole addresses (a Request's url); the manifest's are paths. Both must count as one file.
  const urls = files.map(f => `https://example.test${f}`);
  const web = { own: false, built: true, able: true, manifest, kept: urls, entries: urls.length };
  const is = (got, want) => JSON.stringify(got) === JSON.stringify(want);
  const cases = [
    ['every file kept reads all of them', web, { kind: 'kept', have: 5, of: 5 }],
    ['one file short reads one short', { ...web, kept: urls.slice(1) }, { kind: 'kept', have: 4, of: 5 }],
    ['a kept file the list does not name counts for nothing', { ...web, kept: [...urls.slice(2), 'https://example.test/latest/assets/old-9z.js', 'https://example.test/latest/assets/older-8y.js'] }, { kind: 'kept', have: 3, of: 5 }],
    ['a file the list names twice is one file', { ...web, manifest: { ...manifest, files: [...files, files[2]] } }, { kind: 'kept', have: 5, of: 5 }],
    ['a query on a kept address is the same file', { ...web, kept: urls.map(u => `${u}?v=2`) }, { kind: 'kept', have: 5, of: 5 }],
    ['another channel\'s copy of the same names is not this one\'s', { ...web, kept: files.map(f => `https://example.test${f.replace('/latest', '')}`) }, { kind: 'kept', have: 0, of: 5 }],
    ['no cache of the list\'s version yet is none of them so far', { ...web, kept: null }, { kind: 'kept', have: 0, of: 5 }],
    ['no list and files kept is a count, not a verdict', { ...web, manifest: null, kept: null, entries: 5 }, { kind: 'unlisted', have: 5 }],
    ['no list and nothing kept is no copy', { ...web, manifest: null, kept: null, entries: 0 }, { kind: 'none', why: 'nothing is kept yet and the network is down' }],
    ['an address with no caches keeps none, whatever was fetched', { ...web, able: false }, { kind: 'none', why: 'this address or browser keeps no files' }],
    ['a development build keeps none', { ...web, built: false }, { kind: 'none', why: 'this is a development build' }],
    ['the app carries its own, whatever else is so', { ...web, own: true, built: false, able: false, manifest: null, kept: null, entries: 0 }, { kind: 'own' }],
  ];
  for (const [what, facts, want] of cases) {
    const got = readyCache(facts);
    check(`offline copy: ${what}`, is(got, want), JSON.stringify(got));
  }
  // And through the list: only the whole copy is green, and each other reading says its own thing.
  const through = (facts) => line(showReady({ ...browserNight(), cache: readyCache(facts) }), 'cache');
  const whole = (c) => c.kind === 'own' || (c.kind === 'kept' && c.of > 0 && c.have === c.of);
  check('only a whole copy is green: every other reading is a warning', cases.every(([, f, want]) => through(f).state === (whole(want) ? 'ok' : 'warn')) && cases.filter(([, , want]) => !whole(want)).length === 8, cases.map(([, f]) => through(f).state).join());
  check('an empty list is never "all kept"', through({ ...web, manifest: { ...manifest, files: [] }, kept: [] }).state === 'warn', through({ ...web, manifest: { ...manifest, files: [] }, kept: [] }).says);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
