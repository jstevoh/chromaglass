/**
 * The rules the fades' overlays are held to (PLAN.md 53-13-4e).
 *
 * A Go, a row's take, a deck crossfade and a Send to wall no longer tick
 * through React: each lays an overlay on the ride (lib/ride.ts; 53-13-4b,
 * 4c), and React's settings are the look the fade began from until its last
 * tick. That took thirty renders a second off the desk, and it left a set
 * of readers still asking React where the plate was. This holds each of
 * them to the plate, with the real `SettingRide`, the real ring
 * (lib/lookFadeRing.ts) and the real TV rules (server/tv-remote.js,
 * lib/tvLooks.ts), and no browser:
 *
 * - a fader's soft takeover during a Go (`read`);
 * - Save, and a film render begun during a fade (`shown`);
 * - a Go pressed during a Send to wall (the desk's kind of slot);
 * - a row fade's own word to React, which must not cost it its overlay
 *   (`toldReact`);
 * - a row fade the Go stopped, which must not sit above the Go;
 * - the end of a Go, where the finished look goes up before the ring is
 *   cleared, so nobody told of the ride hears of the old look in between;
 * - the audience's view, which hears every one of these (`news`);
 * - the TV's idle ember, which is for a dark nobody asked for and never for
 *   a Blackout.
 *
 * Each rule is printed beside a control: the same steps the way the code
 * took them before, with the number that gave. A line that could not tell
 * the two apart would be no check of the rule.
 *
 * The lines marked "source" read the hooks' text for the one call each rule
 * needs from them, because a hook cannot be run here. They are the
 * pull request's guard; the wire itself is measured by `npm run castfades`
 * (a real show server, desk and network display), on main.
 */
import { readFileSync } from 'node:fs';
import { SettingRide, rideSlot } from '../src/lib/ride';
import { clearLookFadeRing, onClearLookFade, setLookFadeRing } from '../src/lib/lookFadeRing';
import { LOOK_LEVEL_KEYS } from '../src/lib/mixFade';
import { tvEmberStep, TV_EMBER_OFF, TV_EMBER_AFTER_MS, TV_DARK_LUMA, TV_LIT_LUMA } from '../src/lib/tvLooks';
import { tvDarkMeant, tvLooksFrom, createTvRemote, TV_DARK_DIMMER } from '../server/tv-remote.js';

let failed = 0;
let total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const all = () => true;
/**
 * A source file with its comments taken out, so a "source:" line cannot be
 * kept green by a call that was commented out, or by the sentence beside it
 * that describes the call (both were, before this was here: five fixes
 * commented out, every line still ok).
 */
const src = (p) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

// ── A fader's takeover reads the plate, not React ──────────────────────
{
  const ride = new SettingRide();
  const live = { speed: 1, gelWheel: 0.2 };
  ride.observe(live);
  const atRest = ride.read('speed', live);
  ride.setFadeOverlay({ speed: 3, gelWheel: 0.2 });
  const inFade = ride.read('speed', live);
  check('takeover: during a Go a fader is told where the fade has the setting', inFade === 3 && atRest === 1,
    `reads ${inFade} with the fade at 3 and React still at ${live.speed} (it read ${live.speed} before: the look the Go left)`);
  ride.setKeyOverlay('speed', 4);
  const underTimer = ride.read('speed', live);
  ride.write('speed', 5);
  const underHand = ride.read('speed', live);
  check('takeover: a key\'s own timer is above the Go, and the fader\'s own write above both', underTimer === 4 && underHand === 5, `timer ${underTimer}, hand ${underHand}`);
  const other = new SettingRide();
  other.observe(live);
  other.setFadeOverlay({ speed: 3 });
  other.setFadeOverlay(null);
  check('takeover: with the fade over it reads React again', other.read('speed', live) === 1, `${other.read('speed', live)}`);
}

// ── Save and a stopped fade read the look as the plate has it ──────────
{
  const ride = new SettingRide();
  const live = { a: 1, b: 1, c: 1, d: 1 };
  ride.observe(live);
  const same = ride.shown(live) === live;
  ride.setFadeOverlay({ a: 2, b: 2, c: 2, d: 2 });
  ride.setKeyOverlay('b', 3);
  ride.write('c', 4);
  ride.setWallOverlay({ d: 9 });
  const s = ride.shown(live);
  check('shown: the Go, a key\'s timer and a fader\'s write, each over the last, and the wall\'s own fade left out',
    s.a === 2 && s.b === 3 && s.c === 4 && s.d === 2, `a ${s.a} b ${s.b} c ${s.c} d ${s.d}; React (what Save stored before) has a ${live.a} b ${live.b} c ${live.c} d ${live.d}`);
  check('shown: at rest it is React\'s own object, nothing copied', same);
  check('source: Save asks the ride for the look', /getSettings: \(\) => ride\.shown\(settingsRef\.current\)/.test(src('src/App.tsx')));
  const render = src('src/app/useSongRendering.ts');
  const prepare = render.slice(render.indexOf('prepare: () => {'), render.indexOf('return () => {'));
  const shownAt = prepare.indexOf('.shown(settingsRef.current)'), heldAt = prepare.indexOf('setFadeOverlay(stood'), clearAt = prepare.indexOf('clearLookFadeRing()');
  check('source: a film render begun during a fade reads the look where it stands, and holds it, before it stops the fade',
    shownAt > 0 && heldAt > shownAt && clearAt > heldAt && /kept = \{ settings: stood,/.test(prepare), `shown at ${shownAt}, held at ${heldAt}, ring cleared at ${clearAt}`);
}

// ── A Go pressed during a Send to wall starts from the desk's look ─────
{
  const ride = new SettingRide();
  const live = { hue: 10 };
  ride.observe(live);
  ride.setWallOverlay({ hue: 90 });
  const desk = ride.lay(live, all, { ...rideSlot(), desk: true }).hue;
  const plain = ride.lay(live, all, rideSlot()).hue;
  check('from: a desk\'s slot does not take the wall\'s overlay', desk === 10 && plain === 90, `desk ${desk}; a plain slot, as the Go used, ${plain}: the wall's half-faded look`);
  const fades = src('src/app/useLookFades.ts');
  check('source: the Go lays where it starts from with a desk\'s slot', /const from = ride\.lay\(liveBase[^\n]*\{ \.\.\.rideSlot\(\), desk: true \}\)/.test(fades));
}

// ── A row fade's own word to React does not cost it its overlay ────────
{
  const run = (tell, arrives) => {
    const ride = new SettingRide();
    ride.observe({ rowLevel: 0.2 });
    ride.setKeyOverlay('rowLevel', 0.5);
    if (tell) ride.toldReact({ rowLevel: 0.5 });
    // The timer steps on before React has rendered what it was told.
    ride.setKeyOverlays({ rowLevel: 0.52 });
    ride.observe({ rowLevel: arrives });
    return ride.readKeyOverlay('rowLevel');
  };
  const told = run(true, 0.5), untold = run(false, 0.5), edited = run(true, 0.9);
  check('echo: React rendering the fade\'s own flush a tick late leaves the overlay where the fade has it', told === 0.52,
    `overlay ${told}; without the fade saying what it told React, as before, ${untold === undefined ? 'dropped (the plate steps back to 0.5)' : untold}`);
  check('echo: the control is the fault (untold, the overlay is dropped)', untold === undefined, `${untold}`);
  check('echo: somebody else\'s edit of the key still takes it from the fade', edited === undefined, `${edited === undefined ? 'dropped' : edited}`);
  check('source: the row fade says what it told React, at the press and at each flush', (src('src/app/useRowFades.ts').match(/\.toldReact\(/g) ?? []).length === 2);
}

// ── A row fade the Go stopped does not sit above the Go ────────────────
{
  const key = LOOK_LEVEL_KEYS[0];
  const run = (drop) => {
    const ride = new SettingRide();
    const live = { [key]: 0.1 };
    ride.observe(live);
    ride.setKeyOverlay(key, 0.3);            // a row fade, stopped at 0.3 by the Go
    const slot = { ...rideSlot(), desk: true };
    const seen = [];
    for (let i = 0; i <= 4; i++) {
      ride.setFadeOverlay({ [key]: 0.3 + 0.125 * i });
      if (drop && i === 0) for (const k of LOOK_LEVEL_KEYS) ride.clearKeyOverlay(k);
      seen.push(ride.lay(live, all, slot)[key]);
    }
    return seen;
  };
  const now = run(true), was = run(false);
  check(`levels: a Go moves the ${key} a stopped row fade left`, now.join() === '0.3,0.425,0.55,0.675,0.8' && new Set(was).size === 1,
    `${now.join(' ')}; with the row's overlay left up, as before, ${was.join(' ')} (held for the whole Go)`);
  const fades = src('src/app/useLookFades.ts');
  const go = fades.slice(fades.indexOf('const fadeSettingsTo = useCallback'), fades.indexOf('const backExtras = (id: string) => {'));
  const startAt = go.indexOf('ride.setFadeOverlay(step(from, to, 0,'), dropAt = go.indexOf('dropStoppedLevels();', startAt);
  check('source: the Go lays its own overlay at its start and then drops the stopped levels\' (never a tick between the two)',
    startAt > 0 && dropAt > startAt && dropAt - startAt < 200 && /for \(const k of LOOK_LEVEL_KEYS\) ride\.clearKeyOverlay\(k\)/.test(go), `overlay at ${startAt}, drop at ${dropAt}`);
}

// ── The end of a Go: the finished look before the ring is cleared ──────
{
  const run = (finalFirst) => {
    const ride = new SettingRide();
    const live = { dimmer: 1 };                 // the look the Go left: React has it until the Go's last tick
    ride.observe(live);
    // The ride's own rule for the ring's clearing, the one `useWallLook` hands to the ring.
    const unhook = onClearLookFade(ride.ringCleared);
    const slot = rideSlot();
    const told = [];
    const quiet = ride.news(() => told.push(ride.ahead(live, all, slot).dimmer));
    setLookFadeRing('item', 'look', 0);
    ride.setFadeOverlay({ dimmer: 0.1 });       // the last tick but one of a Go to black
    const final = { dimmer: 0 };
    if (finalFirst) ride.endFade(final, clearLookFadeRing);   // the call both ends of a Go make
    else { clearLookFadeRing(); ride.setFadeOverlay(final, true); }
    quiet(); unhook();
    return told;
  };
  const now = run(true), was = run(false);
  check('end: nobody told of the ride hears of the old look at a Go\'s last tick', now.join() === '0.1,0' && was.includes(1),
    `told ${now.join(' then ')}; ring cleared first, as before, ${was.join(' then ')} (a frame of the old look at full)`);
  const fades = src('src/app/useLookFades.ts');
  const go = fades.slice(fades.indexOf('const fadeSettingsTo = useCallback'), fades.indexOf('const backExtras = (id: string) => {'));
  const bare = [...go.matchAll(/clearLookFadeRing\(\)/g)].length;
  const ends = [...go.matchAll(/ride\.endFade\((?:ride\.readsFadeOverlay|bypassReact) \? step\(from, to, 1, [^\n]* : null, clearLookFadeRing\);/g)].length;
  const handed = /onClearLookFade\(ride\.ringCleared\)/.test(src('src/app/useWallLook.ts'));
  check('source: both ends of a Go (a cut, and a fade\'s last tick) go through that call with the finished look, and clear the ring nowhere else',
    ends === 2 && bare === 0 && handed, `${ends} of 2 ends through ride.endFade, ${bare} bare clearing${bare === 1 ? '' : 's'} of the ring in a Go, the ring handed the ride's own rule: ${handed}`);
}

// ── The audience's view hears every overlay ────────────────────────────
{
  const ride = new SettingRide();
  const live = { dimmer: 1, rowLevel: 0 };
  ride.observe(live);
  let heard = 0;
  const quiet = ride.news(() => { heard++; });
  const steps = [
    ['a Go\'s tick', () => ride.setFadeOverlay({ dimmer: 0.5, rowLevel: 0 })],
    ['a row fade\'s press', () => ride.setKeyOverlay('rowLevel', 0.2)],
    ['a row fade\'s tick', () => ride.setKeyOverlays({ rowLevel: 0.3 })],
    ['a hand taking a key', () => ride.clearKeyOverlay('rowLevel')],
    ['a Send to wall\'s tick', () => ride.setWallOverlay({ dimmer: 0.7 })],
    ['a fader\'s write', () => ride.write('dimmer', 0.6)],
  ];
  const silent = [];
  for (const [what, step] of steps) { const n = heard; step(); if (heard !== n + 1) silent.push(what); }
  quiet();
  check('news: a listener is told once of each kind of change a fade makes', silent.length === 0, silent.length ? `not told of: ${silent.join(', ')}` : `${heard} of ${steps.length}`);
  const wall = src('src/app/useWallLook.ts');
  const feed = src('src/app/useCastFeed.ts');
  check('source: the audience\'s view carries the ride\'s news', /cast: Object\.assign\(laid\.cast, \{ news: ride\.news \}\)/.test(wall));
  check('source: the cast listens to it while a screen is joined, and nudges its throttle',
    /const rideNews = ridePlate\.cast\.news;/.test(feed) && /if \(!castJoined \|\| !rideNews\) return;\s*return rideNews\(\(\) => castNudgeRef\.current\(\)\);/.test(feed));
  check('source: the wall\'s layer count is told to React at the tick the fade switches it', /if \(cur\.layerCount !== layers\) \{\s*layers = cur\.layerCount;\s*setWallLook\(/.test(wall));
}

// ── The TV's ember is for a dark nobody asked for ──────────────────────
{
  const PRESETS = [{ id: 'classic', name: 'Classic Oil' }, { id: 'coral', name: 'Neon Coral Reef' }];
  const lit = { presets: PRESETS, activePresetId: 'classic', blackout: false, settings: { dimmer: 1 } };
  const meant = [
    ['Blackout', { ...lit, blackout: true }, true],
    ['the dimmer at nothing', { ...lit, settings: { dimmer: 0 } }, true],
    ['the dimmer at 0.02', { ...lit, settings: { dimmer: 0.02 } }, true],
    ['the dimmer at 0.03', { ...lit, settings: { dimmer: 0.03 } }, false],
    ['the dimmer at a tenth', { ...lit, settings: { dimmer: 0.1 } }, false],
    ['a lit plate', lit, false],
    ['no state', null, false],
  ];
  const wrong = meant.filter(([, s, want]) => tvDarkMeant(s) !== want).map(([what]) => what);
  check('tv: the relay knows a dark that was asked for (Blackout, the dimmer at nothing) from one that was not', wrong.length === 0, wrong.length ? `wrong on: ${wrong.join(', ')}` : `${meant.length} of ${meant.length}`);
  const r = createTvRemote();
  const first = r.onDisplayState(lit);
  const turned = r.onDisplayState({ ...lit, settings: { dimmer: 0.8 } });
  const out = r.onDisplayState({ ...lit, blackout: true });
  const back = r.onDisplayState(lit);
  check('tv: the TVs are told when Blackout goes on and when it comes off, and not of a dial',
    first?.dark === false && turned === null && out?.dark === true && back?.dark === false && tvLooksFrom(lit).dark === false,
    `joined dark ${first?.dark}, a dial ${turned === null ? 'no message' : 'a message'}, Blackout dark ${out?.dark}, lifted dark ${back?.dark}`);

  /** Readings of a black picture every half second for `seconds`; the first reading at which the ember is up, or null. */
  const upAfter = (word, seconds = 12) => {
    let e = TV_EMBER_OFF;
    for (let ms = 500; ms <= seconds * 1000; ms += 500) { e = tvEmberStep(e, 0, word, 500); if (e.on) return ms; }
    return null;
  };
  const idle = upAfter(false), blackout = upAfter(true), old = upAfter(undefined);
  check('tv: a picture gone dark by itself still gets its ember, after four and a half seconds', idle === 4500 && TV_EMBER_AFTER_MS === 4500 && TV_DARK_DIMMER === 0.02, `up after ${idle} ms`);
  check('tv: a Blackout never does', blackout === null, `${blackout === null ? 'never in 12 s' : `up after ${blackout} ms`}; by the picture alone, as before, up after ${idle} ms`);
  check('tv: nor does a relay that does not say which dark it is', old === null, old === null ? 'never in 12 s' : `up after ${old} ms`);
  // The ember is up over a paused record; the performer presses Blackout, then lifts it while the picture is still black.
  let e = TV_EMBER_OFF;
  for (let i = 0; i < 12; i++) e = tvEmberStep(e, 0, false, 500);
  const wasUp = e.on;
  e = tvEmberStep(e, 0, true, 500);
  const downAtOnce = !e.on && e.darkMs === 0;
  e = tvEmberStep(e, 0, false, 500);
  check('tv: Blackout takes a standing ember down, and lifting it starts the wait again (no flash before the picture is back)', wasUp && downAtOnce && !e.on && e.darkMs === 500, `up ${wasUp}, down at the press ${downAtOnce}, ${e.darkMs} ms counted after the lift`);
  let f = TV_EMBER_OFF;
  for (let i = 0; i < 12; i++) f = tvEmberStep(f, 0, false, 500);
  // The lumas as numbers, not as the module's own names for them: a threshold moved is a line gone red.
  const held = tvEmberStep(f, 0.04, false, 500).on && TV_DARK_LUMA === 0.03 && TV_LIT_LUMA === 0.05;
  const litAgain = tvEmberStep(f, 0.05, false, 500).on;
  const noFrame = tvEmberStep(f, null, false, 500).on;
  check('tv: the ember holds between the two lumas, and goes when the picture is lit or there is none', held && !litAgain && !noFrame, `between ${held}, lit ${litAgain}, no frame ${noFrame}`);
  const tv = src('src/components/TvDisplay.tsx');
  check('source: the TV page asks that rule, and the laptop\'s word again where it draws the ember',
    /ember = tvEmberStep\(ember, luma, darkMeantRef\.current, 500\);/.test(tv) && /const showEmber = \(live && idleEmber && looks\.dark === false\)/.test(tv) && /dark: typeof m\.dark === 'boolean' \? m\.dark : undefined/.test(tv));
}

console.log(failed ? `\nfadeoverlay: ${failed} of ${total} failed` : `\nfadeoverlay: all ${total} passed`);
process.exit(failed ? 1 : 0);
