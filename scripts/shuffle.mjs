#!/usr/bin/env node
/**
 * Favorites and Shuffle (PLAN 14z-7, 14z-8): the rules, in node.
 *
 *   npm run shuffle        (node, a second)
 *
 * What was asked. The owner wanted to star the looks they love and have the
 * app move through them by itself, on a timer or on a drop (the way
 * Synesthesia and MilkDrop do), where until now a look changed by itself only
 * when the song did, or when a sequence was written by hand. The rules live in
 * `src/lib/shuffle.ts` (when a change is due, and which looks it is among) and
 * `src/lib/favorites.ts` (the starred list); `src/app/useShuffle.ts` only reads
 * the moment four times a second and sends what `step` answers. So nearly everything that can
 * go wrong can be asked here, with a clock this file turns by hand:
 *
 *   1. Off is the default, and off never changes a look: a show that never
 *      touches the setting plays as it did.
 *   2. On a Timer changes once per stay, not once per tick: ten changes in
 *      ten minutes at a minute's stay, the first a whole stay after it began.
 *   3. A look changed by anything else (a hand, a set, a new song) starts the
 *      stay again, so Shuffle never cuts short a look someone just chose.
 *   4. The stay is held to 10 s .. 10 min whatever a file or a cord writes.
 *   5. On a Drop waits out the stay and then changes on the first drop heard
 *      after it: not on a drop from before, not on one already seen, not on
 *      one that is old news by the time it is read, and never on the clock.
 *   6. Held (the show stopped, a render, the Design desk, a sequence running,
 *      a look still fading in, a Go waiting for the bar) nothing changes, and letting go is followed by
 *      a whole stay. Asked of `ShuffleClock.step`, the one call the page's
 *      hook makes, each hold by itself; and of the same step, that a hand's
 *      slow Go is not replaced mid-fade, that a change of mode starts the
 *      stay again, and that it never picks the look it is told the show is on.
 *      And where in the music a change lands: a timer's where the room's Go On
 *      says, a drop's at once (6i), and when a look left waiting is called off (6j).
 *   7. It moves through the starred looks when two or more are starred and
 *      playable, through every look otherwise; never to the look on the
 *      plate, never to a locked pack's or a close-up look, and a star on a
 *      look that is gone counts for nothing.
 *   8. The starred list: a star goes on and comes off, is written where the
 *      show backup carries it, survives junk in that store, is heard by
 *      whoever listens, and is read again when another window changes it.
 *   9. The two settings are the room's (a look neither carries nor changes
 *      them), pass the sanitiser only with a mode that exists, and the dial
 *      is learnable and greyed while Shuffle is off.
 *
 * Controls, so a line cannot pass by asking nothing: 2c counts every change a
 * clock that forgot to start its stay again would make (one a tick: 2,161
 * against 10), 5f runs the same drops through On a Timer to show the clock is
 * what is being told apart, and 7e turns the stars off to show the pool is
 * what kept the picks among them. 6h tells the step "no look is up", as the
 * page first did for a look whose dial had been moved, and counts how often
 * it then picks the look already up.
 */
import {
  ShuffleClock, shuffleHeld, shuffleDropsWait, shufflePool, shufflePick, shuffleFadeSeconds,
  SHUFFLE_EVERY_MIN, SHUFFLE_EVERY_MAX, SHUFFLE_EVERY_DEFAULT, SHUFFLE_DROP_FRESH_S, SHUFFLE_MIN_STARS,
} from '../src/lib/shuffle.ts';
import { FAVORITES_KEY, FAVORITES_MAX, favorites, isFavorite, toggleFavorite, onFavorites, reloadFavorites, favoritePool } from '../src/lib/favorites.ts';
import { forgetPicks } from '../src/lib/lookPick.ts';
import { DEFAULT_SETTINGS, LOOK_SHUFFLE_MODES } from '../src/types.ts';
import { PRESETS } from '../src/presets.ts';
import { sanitizePatch } from '../src/lib/sanitizeSettings.ts';
import { isRoomKey, lookOf } from '../src/lib/lookFade.ts';
import { settingDisabledReason } from '../src/lib/settingGate.ts';
import { LEARNABLE_SETTINGS } from '../src/lib/midi.ts';
import { BACKUP_KEYS } from '../src/lib/showKit.ts';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

/** The hook's own tick, four times a second. */
const TICK = 0.25;
/**
 * Turn a clock from `from` to `to` seconds and list when it said a change was
 * due and why. `drops` are the song's drops in seconds; the song's time is the
 * clock's here, as it is on the page while one song plays. `lag` reads the
 * song's shape that many seconds late, as a stalled page would.
 */
function run(clock, { from = 0, to, mode, every, drops = [], lag = 0, onTick = null }) {
  const fired = [];
  for (let i = Math.round(from / TICK); i <= Math.round(to / TICK); i++) {
    const now = i * TICK;
    const heard = drops.filter(d => d <= now - lag);
    const last = heard.length ? heard[heard.length - 1] : null;
    if (onTick?.(now, clock) === 'held') continue;
    const why = clock.tick(now, mode, every, last, now);
    if (why) fired.push({ at: now, why });
  }
  return fired;
}
const fresh = (at = 0) => { const c = new ShuffleClock(); c.restart(at); return c; };
const times = fired => fired.map(f => f.at).join(', ');

// 1. Off.
{
  check('1a. Shuffle is off by default, with a minute\'s stay waiting on the dial',
    DEFAULT_SETTINGS.lookShuffle === 'off' && DEFAULT_SETTINGS.lookShuffleEvery === SHUFFLE_EVERY_DEFAULT && SHUFFLE_EVERY_DEFAULT === 60,
    `${DEFAULT_SETTINGS.lookShuffle}, ${DEFAULT_SETTINGS.lookShuffleEvery} s`);
  const off = run(fresh(), { to: 3600, mode: 'off', every: 10, drops: [30, 300, 1800] });
  check('1b. off changes nothing in an hour, drops or no drops', off.length === 0, `${off.length} changes`);
  check('1c. the modes are Off, On a Timer and On a Drop, Off first', LOOK_SHUFFLE_MODES.join() === 'off,timer,drop', LOOK_SHUFFLE_MODES.join());
}

// 2. On a Timer.
{
  const t = run(fresh(), { to: 600, mode: 'timer', every: 60 });
  check('2a. On a Timer, a minute\'s stay: ten changes in ten minutes, each a minute after the last',
    t.length === 10 && t.every((f, i) => f.at === 60 * (i + 1) && f.why === 'timer'), `at ${times(t)} s`);
  const early = run(fresh(), { to: 59.75, mode: 'timer', every: 60 });
  check('2b. and none before the first stay is over', early.length === 0, `${early.length} in the first 59.75 s`);
  // The control: what a clock that never started its stay again would do.
  const stuck = fresh();
  let every = 0;
  for (let i = 0; i <= 600 / TICK; i++) { if (stuck.tick(i * TICK, 'timer', 60)) { every++; stuck.restart(0); } }
  check('2c. control: a clock put back to the start after each change asks for one every tick', every > 2000, `${every} changes against 10`);
}

// 3. Any other change of look starts the stay again.
{
  const c = fresh();
  const a = run(c, { to: 45, mode: 'timer', every: 60 });
  c.restart(45); // the hook does this when the look on the plate changes
  const b = run(c, { from: 45.25, to: 200, mode: 'timer', every: 60 });
  check('3. a look chosen by hand 45 s in gets its whole minute: the next change is at 105 s, not 60',
    a.length === 0 && b[0]?.at === 105 && b[1]?.at === 165, `changes at ${times(b)} s`);
}

// 4. The stay's limits.
{
  const first = every => run(fresh(), { to: 900, mode: 'timer', every })[0]?.at;
  const got = [first(1), first(0), first(-5), first(1e6), first(NaN), first(Infinity)];
  check(`4. the stay is held to ${SHUFFLE_EVERY_MIN} s .. ${SHUFFLE_EVERY_MAX} s, and a stay that is no number is the default`,
    got[0] === SHUFFLE_EVERY_MIN && got[1] === SHUFFLE_EVERY_MIN && got[2] === SHUFFLE_EVERY_MIN && got[3] === SHUFFLE_EVERY_MAX && got[4] === SHUFFLE_EVERY_DEFAULT && got[5] === SHUFFLE_EVERY_DEFAULT,
    `a stay of 1, 0, -5, 1e6, NaN, Infinity first changes at ${got.join(', ')} s`);
}

// 5. On a Drop.
{
  const a = run(fresh(), { to: 300, mode: 'drop', every: 60, drops: [20, 75.1, 90, 180] });
  check('5a. On a Drop: the drop at 20 s is inside the stay, the one at 75.1 s changes the look, the one at 90 s is inside the next stay, the one at 180 s changes it',
    a.length === 2 && a[0].at === 75.25 && a[1].at === 180 && a.every(f => f.why === 'drop'), `changes at ${times(a)} s`);
  const none = run(fresh(), { to: 900, mode: 'drop', every: 60 });
  check('5b. with no drop it never changes: the clock alone is not a reason', none.length === 0, `${none.length} in 15 minutes`);
  const seen = run(fresh(), { to: 300, mode: 'drop', every: 60, drops: [59.5] });
  check('5c. a drop heard half a second before the stay ended is not kept for after it', seen.length === 0, `${seen.length} changes`);
  const onTheLine = run(fresh(), { to: 300, mode: 'drop', every: 60, drops: [59.9] });
  check('5d. a drop first heard on the tick the stay ends does change it', onTheLine.length === 1 && onTheLine[0].at === 60, `changes at ${times(onTheLine)} s`);
  const late = run(fresh(), { to: 300, mode: 'drop', every: 60, drops: [100], lag: SHUFFLE_DROP_FRESH_S + 1 });
  const intime = run(fresh(), { to: 300, mode: 'drop', every: 60, drops: [100], lag: SHUFFLE_DROP_FRESH_S - 0.5 });
  check(`5e. a drop read more than ${SHUFFLE_DROP_FRESH_S} s late is old news (the music has moved on); read 1 s late it still lands`,
    late.length === 0 && intime.length === 1 && intime[0].at === 101, `late: ${late.length} changes; 1 s late: at ${times(intime)} s`);
  const timer = run(fresh(), { to: 300, mode: 'timer', every: 60, drops: [20, 75.1, 90, 180] });
  check('5f. control: the same song On a Timer changes on the minute, whatever the drops', timer.length === 5 && timer.every((f, i) => f.at === 60 * (i + 1)), `at ${times(timer)} s`);
  // Switching to On a Drop mid-song: a drop that went by in another mode is not a new one. The
  // stay is long over when the mode changes (no restart here: the clock alone is asked), and the
  // drop is three quarters of a second old, fresh enough to act on, so the one thing that can
  // stop the change is the clock having marked the drop as seen while it was off or on a timer.
  const after = ['off', 'timer'].map(was => {
    const sw = new ShuffleClock();
    run(sw, { to: 100, mode: was, every: was === 'timer' ? 600 : 60, drops: [99.5] });
    return run(sw, { from: 100.25, to: 101, mode: 'drop', every: 60, drops: [99.5] }).length;
  });
  const unseen = new ShuffleClock();
  unseen.tick(0, 'off', 60);
  const control = unseen.tick(100.25, 'drop', 60, 99.5, 100.25);
  check('5g. a drop that went by while Shuffle was off, or On a Timer, is not a new drop when the mode is changed to On a Drop',
    after.join() === '0,0' && control === 'drop', `changes after off, after timer: ${after.join(', ')}; control, the same drop first seen On a Drop: ${control}`);
  const c = fresh(0);
  check('5h. a "last drop" later than the song\'s own clock (a new song began; the drop is the old one\'s) is not acted on',
    c.tick(100, 'drop', 60, 80, 5) === null && fresh(0).tick(100, 'drop', 60, 80, 80.5) === 'drop', 'song at 5 s, drop at 80 s: nothing; song at 80.5 s: a change');
  const back = new ShuffleClock();
  back.restart(1000);
  const wound = run(back, { to: 200, mode: 'timer', every: 60 });
  check('5i. a clock that starts again from nought (the show\'s clock was set back) is not waited out: the stay counts from the new nought',
    wound[0]?.at === 60, `first change at ${wound[0]?.at ?? 'never'} s after a stay that began at 1000 s`);
}

// 6. Held, and the one step the page takes (`ShuffleClock.step`: app/useShuffle.ts only reads the moment and sends the answer).
{
  const free = { isActive: true, renderHold: false, designing: false, sequencerRunning: false, fading: false, waiting: false, goOn: 'now' };
  const holds = [['the show stopped', { isActive: false }], ['a render', { renderHold: true }], ['the Design desk', { designing: true }], ['a sequence', { sequencerRunning: true }], ['a look fading in', { fading: true }], ['a Go waiting for the bar', { waiting: true }]];
  const each = holds.map(([, p]) => shuffleHeld({ ...free, ...p }));
  check('6a. held while the show is stopped, a film renders, the Design desk is open, a sequence runs, a look is fading in or a Go waits for the music; free otherwise',
    shuffleHeld(free) === false && each.length === 6 && each.every(Boolean), `free ${shuffleHeld(free)}; each alone ${each.join(', ')}`);

  let seed = 0x5eed1234;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  const house = PRESETS.filter(p => !p.pack && !p.settings.macroMode);
  const stars = house.slice(0, 3).map(p => p.id);
  /**
   * Play the page: a step every quarter second, the look the show is on
   * becoming whatever was sent (as the page's pinned look does when a Go
   * begins). `at(now)` may change anything about the moment, and `hand(now)`
   * may name a look a hand sent.
   */
  const play = ({ from = 0, to, clock = new ShuffleClock(), look = stars[0], at = () => ({}), hand = () => null, starred = stars }) => {
    forgetPicks();
    const sent = [];
    let current = look;
    for (let i = Math.round(from / TICK); i <= Math.round(to / TICK); i++) {
      const now = i * TICK;
      current = hand(now) ?? current;
      const go = clock.step({ ...free, now, mode: 'timer', every: 60, deskFade: 8, lookId: current, lastDrop: null, songTime: now, ...at(now) },
        () => ({ all: PRESETS, starred, rand }));
      if (go) { sent.push({ at: now, from: current, ...go }); current = go.id; }
    }
    return sent;
  };
  const when = sent => sent.map(s => s.at).join(', ');

  const plain = play({ to: 200 });
  check('6b. the step, left alone On a Timer: a starred look every minute, twice the desk\'s fade each',
    plain.length === 3 && plain[0].at === 60 && plain.every(s => stars.includes(s.id) && s.id !== s.from && s.seconds === 16), `sent at ${when(plain)} s, fades ${plain.map(s => s.seconds).join(', ')} s`);
  const heldRuns = holds.map(([name, p]) => ({ name, sent: play({ to: 400, at: now => (now >= 30 && now < 200 ? p : {}) }) }));
  check('6c. each hold alone, from 30 s to 200 s: nothing is sent while it lasts, and the first change is a whole stay after it ends (259.75 s)',
    heldRuns.every(r => r.sent.length > 0 && r.sent[0].at === 259.75), heldRuns.map(r => `${r.name}: first at ${r.sent[0]?.at ?? 'never'} s`).join('; '));
  const byHand = play({ to: 200, hand: now => (now === 45 ? 'a-look-chosen-by-hand' : null) });
  check('6d. a look sent by hand 45 s into a stay gets its whole minute: the next change is at 105 s, not 60',
    byHand[0]?.at === 105 && byHand[0].from === 'a-look-chosen-by-hand', `sent at ${when(byHand)} s`);
  // A Go of eight seconds pressed six seconds into a ten second stay, as the review found it: the
  // look is "fading in" from 6 s to 14 s. It is up, whole, for ten seconds before anything replaces it.
  const slowGo = play({ to: 60, at: now => ({ every: 10, fading: now >= 6 && now < 14 }), hand: now => (now === 6 ? 'a-slow-go' : null) });
  check('6e. a hand\'s eight second Go, six seconds into a ten second stay, is not replaced mid-fade: the next change is ten seconds after it has arrived',
    slowGo[0]?.at === 23.75 && slowGo[0].from === 'a-slow-go', `sent at ${when(slowGo)} s (the fade ended at 14 s)`);
  const modeClock = new ShuffleClock();
  const onTimer = play({ to: 45, clock: modeClock });
  const onDrop = play({ from: 45.25, to: 100, clock: modeClock, at: now => ({ mode: 'drop', lastDrop: now >= 61 ? 61 : null, songTime: now }) });
  const sameMode = play({ to: 100, at: now => ({ mode: 'drop', lastDrop: now >= 61 ? 61 : null, songTime: now }) });
  check('6f. changing the mode starts the stay again: a drop at 61 s changes the look when On a Drop ran from the start, and not when it was chosen at 45 s',
    onTimer.length === 0 && onDrop.length === 0 && sameMode.length === 1 && sameMode[0].at === 61 && sameMode[0].seconds === 1,
    `chosen at 45 s: ${onDrop.length} changes; from the start: at ${when(sameMode)} s, a fade of ${sameMode[0]?.seconds} s`);
  // A drop heard while held. The song's clock stands still after it (the music was paused), so by
  // its age alone the drop would still be fresh when the stay that follows the hold runs out.
  const paused = play({ to: 40, at: now => ({ mode: 'drop', every: 10, designing: now < 5, lastDrop: now >= 4 ? 4 : null, songTime: Math.min(now, 4.5) }) });
  const heardFree = play({ to: 40, at: now => ({ mode: 'drop', every: 10, lastDrop: now >= 14 ? 14 : null, songTime: Math.min(now, 14.5) }) });
  check('6g. a drop that went by while Shuffle was held is not news when it is let go; the same drop heard free, after the stay, is',
    paused.length === 0 && heardFree.length === 1 && heardFree[0].at === 14, `held: ${paused.length} changes; free: at ${when(heardFree)} s`);

  // Where in the music a change lands (PLAN 14z-9): a timer's where the room's Go On says, a drop's at once.
  const places = ['now', 'bar', 'bars4', 'bars8', 'bars16', 'section'];
  const onTimerAt = places.map(goOn => play({ to: 61, at: () => ({ goOn }) })[0]?.on);
  const onDropAt = places.map(goOn => play({ to: 61, at: now => ({ goOn, mode: 'drop', every: 10, lastDrop: now >= 20 ? 20 : null }) })[0]?.on);
  check('6i. a timer\'s change asks to land where Go On says, each of the six; a drop\'s asks to land now whatever it says',
    onTimerAt.join() === places.join() && onDropAt.length === 6 && onDropAt.every(o => o === 'now'), `timer: ${onTimerAt.join(', ')}; drop: ${onDropAt.join(', ')}`);
  // A look Shuffle left waiting is dropped when Shuffle is turned off or held, and not by the wait or the fade it is itself the cause of.
  const drops = (p) => shuffleDropsWait({ ...free, mode: 'timer', waiting: true, ...p });
  const stops = holds.slice(0, 4).map(([, p]) => drops(p));
  check('6j. a look Shuffle left waiting for the bar is called off by Off, by On a Drop, by a stopped show, a render, the Design desk and a sequence; its own wait or a fade does not call it off',
    !drops({}) && !drops({ fading: true }) && drops({ mode: 'off' }) && drops({ mode: 'drop' }) && stops.length === 4 && stops.every(Boolean), `free ${drops({})}, fading ${drops({ fading: true })}; Off ${drops({ mode: 'off' })}, On a Drop ${drops({ mode: 'drop' })}; ${holds.slice(0, 4).map(([n], i) => `${n} ${stops[i]}`).join(', ')}`);

  // The look it is told the show is on is the one it never picks. Each round a hand puts one of
  // the three starred looks up (so the picker's own memory of what it sent knows nothing of it),
  // the step sees it, and a stay later a change is due.
  const rounds = toldTheLook => {
    const clock = new ShuffleClock();
    let same = 0, n = 0;
    for (let i = 1; i <= 300; i++) {
      forgetPicks();
      const up = stars[i % 3];
      const moment = now => ({ ...free, now, mode: 'timer', every: 60, deskFade: 8, lookId: toldTheLook ? up : null, lastDrop: null, songTime: 0 });
      // Told the look, the first step sees the hand's change and starts the stay; told nothing, it sees no change and the stay is long over.
      const go = clock.step(moment(i * 2000), () => ({ all: PRESETS, starred: stars, rand })) ?? clock.step(moment(i * 2000 + 700), () => ({ all: PRESETS, starred: stars, rand }));
      if (!go) continue;
      n++;
      if (go.id === up) same++;
    }
    return { n, same };
  };
  const told = rounds(true), untold = rounds(false);
  check('6h. 300 changes among three starred looks, told which look the show is on: never to that look. Control: told "no look" (what the page said of a look whose dial had been moved), it picks the look already up about one time in three',
    told.n === 300 && told.same === 0 && untold.n === 300 && untold.same > 60, `told: ${told.same} of ${told.n} to the look already up; untold: ${untold.same} of ${untold.n}`);
}

// 7. Which looks.
{
  const house = PRESETS.filter(p => !p.pack && !p.settings.macroMode);
  const [a, b, c] = house;
  const macro = PRESETS.find(p => p.settings.macroMode);
  const packed = PRESETS.find(p => p.pack && !p.settings.macroMode);
  const ids = pool => pool.map(p => p.id).join(', ');
  check('7a. with no star, or one, Shuffle moves through every look',
    shufflePool(PRESETS, []) === PRESETS && shufflePool(PRESETS, [a.id]) === PRESETS && SHUFFLE_MIN_STARS === 2, `${shufflePool(PRESETS, [a.id]).length} looks of ${PRESETS.length}`);
  const two = shufflePool(PRESETS, [b.id, a.id]);
  check('7b. with two starred, through those two alone', two.length === 2 && two.includes(a) && two.includes(b), ids(two));
  const gone = shufflePool(PRESETS, [a.id, 'user-that-was-deleted', 'no-such-look']);
  check('7c. a star on a look that is gone counts for nothing: one real star is still "every look"', gone === PRESETS, `${gone.length} looks`);
  const locked = pack => !!pack;
  const unplayable = macro && packed ? shufflePool(PRESETS, [a.id, macro.id, packed.id], locked) : null;
  check('7d. nor does a star on a close-up look or on a locked pack\'s: one playable star of three is "every look"',
    !!macro && !!packed && unplayable === PRESETS && shufflePool(PRESETS, [a.id, packed.id]).length === 2,
    macro && packed ? `${macro.id} (close-up), ${packed.id} (pack ${packed.pack}); unlocked, the pack's star counts` : 'no close-up or pack look on the shelf to ask with');

  // The picks. A fixed stream, so a failure is the same failure every run.
  let seed = 0x1234abcd;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  const tour = (starred, n, lockedFn = () => false) => {
    forgetPicks();
    const out = [];
    let current = a.id;
    for (let i = 0; i < n; i++) {
      const next = shufflePick(PRESETS, starred, rand, { currentId: current, locked: lockedFn });
      if (!next) break;
      out.push({ from: current, to: next.id });
      current = next.id;
    }
    return out;
  };
  const stars = [a.id, b.id, c.id];
  const t3 = tour(stars, 600);
  const count3 = stars.map(id => t3.filter(s => s.to === id).length);
  check('7e. 600 changes with three starred: every one to a starred look, never to the look on the plate, each star visited',
    t3.length === 600 && t3.every(s => stars.includes(s.to) && s.to !== s.from) && count3.every(n => n > 100), `${stars.map((id, i) => `${id} ${count3[i]}`).join(', ')}`);
  const t0 = tour([], 600);
  const outside = t0.filter(s => !stars.includes(s.to)).length;
  check('    control: with no star the same 600 changes go all over the shelf', outside > 500 && t0.every(s => s.to !== s.from), `${outside} of 600 to other looks, ${new Set(t0.map(s => s.to)).size} different looks`);
  const t2 = tour([a.id, b.id], 40);
  check('7f. with two starred it goes back and forth between them', t2.length === 40 && t2.every((s, i) => s.to === (i % 2 === 0 ? b.id : a.id)), `${t2.slice(0, 4).map(s => s.to).join(', ')}, ...`);
  const tl = tour([a.id, b.id, packed?.id ?? ''], 200, locked);
  check('7g. a starred look in a locked pack is never sent', !!packed && tl.length === 200 && tl.every(s => s.to === a.id || s.to === b.id), `${tl.filter(s => s.to === packed?.id).length} of 200 to ${packed?.id}`);
  const tAll = tour([], 600, locked);
  const packIds = new Set(PRESETS.filter(p => p.pack).map(p => p.id));
  check('    nor is any locked pack\'s look when nothing is starred and Shuffle tours the whole shelf; unlocked, the packs are toured too',
    packIds.size > 0 && tAll.length === 600 && tAll.every(s => !packIds.has(s.to)) && tour([], 600).some(s => packIds.has(s.to)),
    `${tAll.filter(s => packIds.has(s.to)).length} of 600 to a pack's look while locked; ${tour([], 600).filter(s => packIds.has(s.to)).length} unlocked`);
  const tOne = tour([a.id, packed?.id ?? ''], 200, locked);
  const seenOne = new Set(tOne.map(s => s.to));
  check('    and one free star beside one locked star is "every look": the tour goes round the shelf, not back and forth to the one star',
    !!packed && tOne.length === 200 && seenOne.size > 2 && !seenOne.has(packed.id), `${seenOne.size} different looks in 200 changes, ${tOne.filter(s => s.to === packed?.id).length} to ${packed?.id}`);
  forgetPicks();
  check('7h. a drop lands in a second; the timer\'s change takes twice the desk\'s fade and never under four seconds',
    shuffleFadeSeconds('drop', 8) === 1 && shuffleFadeSeconds('timer', 8) === 16 && shuffleFadeSeconds('timer', 0.5) === 4 && shuffleFadeSeconds('timer', 0) === 4,
    `drop ${shuffleFadeSeconds('drop', 8)} s; timer ${shuffleFadeSeconds('timer', 8)} s at a desk fade of 8, ${shuffleFadeSeconds('timer', 0.5)} s at 0.5`);
}

// 8. The starred list, against a store this file holds.
{
  const store = new Map();
  let writes = 0;
  globalThis.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { writes++; store.set(k, String(v)); },
    removeItem: k => { store.delete(k); },
  };
  // Junk first, before the list is ever read: a store someone else wrote.
  store.set(FAVORITES_KEY, '{"not":"a list"}');
  reloadFavorites();
  const notAList = favorites().length;
  store.set(FAVORITES_KEY, '{broken');
  let threw = false;
  try { reloadFavorites(); } catch { threw = true; }
  check('8a. a store that holds no list, or holds what is not JSON at all, reads as no stars and throws nothing', notAList === 0 && !threw && favorites().length === 0, `${notAList} and ${favorites().length} stars${threw ? ', and it threw' : ''}`);
  store.set(FAVORITES_KEY, JSON.stringify(['classic', 'classic', 7, '', null, 'comet', 'x'.repeat(200)]));
  reloadFavorites();
  check('8b. and a list with repeats and things that are no id keeps its ids once each', favorites().join() === 'classic,comet', favorites().join());

  let heard = 0;
  const stop = onFavorites(() => { heard++; });
  const before = favorites();
  const on = toggleFavorite('galaxy');
  const listAfter = favorites();
  check('8c. a star goes on: it is in the list, in the store the show backup carries, and whoever listens is told once',
    on === true && isFavorite('galaxy') && store.get(FAVORITES_KEY) === '["classic","comet","galaxy"]' && heard === 1 && listAfter !== before && BACKUP_KEYS.some(k => k.key === FAVORITES_KEY),
    `store ${store.get(FAVORITES_KEY)}, heard ${heard}`);
  check('8d. the list is the same array until it changes, so a reader can tell', favorites() === listAfter && favorites() === listAfter);
  const off = toggleFavorite('classic');
  check('8e. and comes off', off === false && !isFavorite('classic') && store.get(FAVORITES_KEY) === '["comet","galaxy"]' && heard === 2, store.get(FAVORITES_KEY));
  // Another window (the wall's, the desk's) wrote the store.
  store.set(FAVORITES_KEY, '["comet"]');
  reloadFavorites();
  const toldOnce = heard === 3;
  reloadFavorites();
  check('8f. another window\'s change is read and told once, and reading the same again tells nobody', favorites().join() === 'comet' && toldOnce && heard === 3, `${favorites().join()}, heard ${heard}`);
  stop();
  toggleFavorite('classic');
  check('8g. a listener that stopped hears no more', heard === 3 && isFavorite('classic'), `heard ${heard}`);
  const pool = favoritePool(PRESETS);
  check('8h. the starred looks come in the shelf\'s order, not the order they were starred', pool.map(p => p.id).join() === PRESETS.filter(p => ['comet', 'classic'].includes(p.id)).map(p => p.id).join() && pool.length === 2, pool.map(p => p.id).join());
  // The cap: a store cannot grow without end.
  store.set(FAVORITES_KEY, '[]');
  reloadFavorites();
  for (let i = 0; i < FAVORITES_MAX + 20; i++) toggleFavorite(`user-${i}`);
  check(`8i. the list stops at ${FAVORITES_MAX}: the next star is refused, and one taken off makes room`,
    favorites().length === FAVORITES_MAX && toggleFavorite('one-more') === false && toggleFavorite('user-0') === false && toggleFavorite('one-more') === true, `${favorites().length} stars`);
  // The cap on the way in too: a store another copy (or a hand) filled past it.
  store.set(FAVORITES_KEY, JSON.stringify(Array.from({ length: FAVORITES_MAX + 20 }, (_, i) => `read-${i}`)));
  reloadFavorites();
  check(`    and a store that already holds more is read as its first ${FAVORITES_MAX}`, favorites().length === FAVORITES_MAX && favorites()[0] === 'read-0' && !isFavorite(`read-${FAVORITES_MAX}`), `${favorites().length} stars read of ${FAVORITES_MAX + 20}`);
  // A store that refuses the write (private mode, a full disk) keeps the star for the visit.
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  store.set(FAVORITES_KEY, '[]');
  reloadFavorites();
  const kept = toggleFavorite('classic');
  check('8j. a store that refuses the write still stars the look for this visit', kept === true && isFavorite('classic'), `writes before it refused: ${writes}`);
}

// 9. The two settings.
{
  const good = sanitizePatch({ lookShuffle: 'drop', lookShuffleEvery: 90 });
  const bad = sanitizePatch({ lookShuffle: 'always' });
  check('9a. the sanitiser keeps every mode that exists and drops one that does not',
    good.lookShuffle === 'drop' && good.lookShuffleEvery === 90 && !('lookShuffle' in bad) && LOOK_SHUFFLE_MODES.every(m => sanitizePatch({ lookShuffle: m }).lookShuffle === m),
    `drop -> ${good.lookShuffle}; always -> ${'lookShuffle' in bad ? bad.lookShuffle : 'dropped'}`);
  const carried = lookOf({ ...DEFAULT_SETTINGS, lookShuffle: 'timer', lookShuffleEvery: 30 });
  check('9b. both are the room\'s: a look does not carry them, so a look sent by Shuffle cannot turn Shuffle off',
    isRoomKey('lookShuffle') && isRoomKey('lookShuffleEvery') && !('lookShuffle' in carried) && !('lookShuffleEvery' in carried),
    `room keys ${isRoomKey('lookShuffle')}, ${isRoomKey('lookShuffleEvery')}; in a look: ${'lookShuffle' in carried}, ${'lookShuffleEvery' in carried}`);
  const dial = LEARNABLE_SETTINGS.find(s => s.key === 'lookShuffleEvery');
  check('9c. Shuffle Every learns a knob across its whole range, and is greyed with the reason while Shuffle is off',
    dial?.min === SHUFFLE_EVERY_MIN && dial?.max === SHUFFLE_EVERY_MAX
    && settingDisabledReason('lookShuffleEvery', { ...DEFAULT_SETTINGS }) === 'needs Shuffle on a Timer or on a Drop'
    && settingDisabledReason('lookShuffleEvery', { ...DEFAULT_SETTINGS, lookShuffle: 'timer' }) === false
    && settingDisabledReason('lookShuffleEvery', { ...DEFAULT_SETTINGS, lookShuffle: 'drop' }) === false,
    `range ${dial?.min} to ${dial?.max} s; off: ${settingDisabledReason('lookShuffleEvery', { ...DEFAULT_SETTINGS })}`);
}

console.log(`\n${failed ? 'FAIL' : 'ok'}  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
