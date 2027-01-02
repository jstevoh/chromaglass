/**
 * Does the plate keep the beat of a live band? (PLAN 14z-15)
 *
 *   npm run livebeat                 the whole check, about half a minute
 *   npm run livebeat -- funk         one style, both rooms, its numbers
 *
 * What was asked: the show on January 19 hears a bar band, from the mixer or
 * from a microphone in the room, and song changes, drops and quiet parts had
 * only ever been tried on records. Ten recordings of bar bands were played
 * through the app's ear, and the worst of what it did was the plainest: the
 * beat clock, which times a beat from the last few kicks, pressed about half
 * of the beats, and about half of its presses fell between them. `BarGrid`,
 * which hears eight seconds of the whole band, had most of those beats right
 * and the clock never asked it. Now it does, where the grid is sure
 * (`src/lib/beatFollow.ts`).
 *
 * No recording can live here, so the songs are made (`liveroom.mjs`): six
 * styles whose every beat is known, on a tempo that wanders 3 %, once as the
 * mixer hands them over and once in a hall with a crowd. Each is heard once
 * by the app's own ear, and two clocks listen side by side: one alone, as the
 * show was, and one that follows the grid. The one alone is this check's
 * control: it must fail the bars, or the songs are too easy to measure
 * anything.
 *
 * What it does not measure: whether the grid is right about a real band (the
 * recordings are where that was read, and the numbers are in the plan's log),
 * and the frame that wires it up, which is read from the source below.
 */
import { readFileSync } from 'node:fs';
import { gig } from './liveroom.mjs';
import { SR } from './arrangement.mjs';
import { SongEar } from '../src/lib/songTrack.ts';
import { BeatClock } from '../src/lib/beatClock.ts';
import { BarGrid } from '../src/lib/barGrid.ts';
import { beatAt } from '../src/lib/hitSource.ts';
import { followBar } from '../src/lib/beatFollow.ts';

/** The show's own: sixty frames a second, Beat Lead and Beat Prediction as they open. */
const FPS = 60, LEAD = 80, TRUST = 0.7;
/** How near a beat a press is on it, seconds: a little over what an eye lets pass between a drum and a picture. */
const NEAR = 0.075;
/** Scored from here on: the grid hears eight seconds, and then has to be sure. */
const FROM = 15;

let passed = 0, failed = 0;
const check = (what, ok, saw = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok  ' : ' FAIL'} ${what}${saw ? ` — ${saw}` : ''}`);
};

/**
 * One song through the app's ear once, and every clock in `how` on it: each
 * `{ trust, follow, gate }`. Their presses, in seconds.
 *
 * `late` is how many frames old the reading is when the loop gets it, and
 * `every` how many frames the loop holds one before it has the next: a page's
 * ear and its picture do not tick together, and a check that hands every
 * frame its own reading cannot see a beat placed by the wrong one.
 */
function play(song, how, { late = 0, every = 1 } = {}) {
  const ear = new SongEar(song.pcm, SR, FPS), grid = new BarGrid();
  const each = how.map((h) => ({ trust: TRUST, gate: true, ...h, clock: new BeatClock(), presses: [] }));
  const queue = [];
  let last = null, now = null;
  for (let i = 0; i < ear.frames; i++) {
    const t = i / FPS, fresh = ear.next();
    // Copied, because the ear writes each reading over the last.
    queue.push(late ? { passage: fresh.passage, features: structuredClone({ ...fresh.features, spectrum: undefined }) } : fresh);
    const given = queue.length > late ? queue.shift() : null;
    if (given && (i % every === 0 || !now)) now = given;
    if (!now) continue;
    const at = beatAt(now.features);
    const heard = at !== null && at !== last ? Math.min(t, at) * 1000 : null;
    if (heard !== null) last = at;
    for (const e of each) {
      const k = e.clock.update(t * 1000, heard, e.trust, LEAD, at === now.features.onsets.kick.at);
      if (k.kick) e.presses.push({ at: t, lands: t + (k.predicted ? LEAD / 1000 : 0) });
    }
    grid.update(now.features, now.features.time);
    for (const e of each) if (e.follow) followBar(e.clock, grid, now.features, e.gate ? now.passage : 1, e.trust, t * 1000, 0);
  }
  return each.map((e) => e.presses);
}

/** The share of presses on a beat, and the share of beats that got one. */
function score(song, presses) {
  const beats = song.beats.filter((b) => b > FROM), p = presses.filter((q) => q.lands > FROM && q.lands < song.end + 0.1);
  const near = (a) => song.beats.some((b) => Math.abs(b - a) < NEAR);
  return {
    on: p.filter((q) => near(q.lands)).length / Math.max(1, p.length),
    beats: beats.filter((b) => p.some((q) => Math.abs(q.lands - b) < NEAR)).length / beats.length,
  };
}
const say = (s) => `${Math.round(s.on * 100)} % of presses on the beat, ${Math.round(s.beats * 100)} % of beats pressed`;

/**
 * [on, beats] each style must reach, from the mixer and in the room. Half-time
 * is pressed on every other beat, its own slow pulse, and funk's "and" kicks
 * are real drums and are pressed, so neither can reach the others' bars.
 */
const BARS = {
  rock: [[0.9, 0.9], [0.9, 0.9]],
  shuffle: [[0.8, 0.9], [0.9, 0.9]],
  'half-time': [[0.8, 0.45], [0.9, 0.45]],
  funk: [[0.6, 0.9], [0.5, 0.75]],
  'six-eight': [[0.8, 0.9], [0.88, 0.88]],
  steppers: [[0.9, 0.9], [0.9, 0.9]],
};

const only = process.argv[2];
if (only && !BARS[only]) { console.error(`no style "${only}": ${Object.keys(BARS).join(', ')}`); process.exit(2); }
const seed = +(process.env.SEED ?? 1);
let alone = 0, rows = 0;
for (const [style, bars] of Object.entries(BARS)) {
  if (only && only !== style) continue;
  for (const [i, where] of ['from the mixer', 'in the room'].entries()) {
    const song = gig(style, { wet: i ? 0.9 : 0, seed }), [a, b] = play(song, [{}, { follow: true }]).map((p) => score(song, p));
    const [on, beats] = bars[i];
    rows++;
    if (a.on < on || a.beats < beats) alone++;
    check(`${style}, ${where}: the plate keeps the band's beat`, b.on >= on && b.beats >= beats, `${say(b)} (bars ${on * 100} and ${beats * 100}; the clock alone ${Math.round(a.on * 100)} and ${Math.round(a.beats * 100)})`);
  }
}
if (!only) {
  check('control: the clock alone fails most of those bars', alone >= 8, `${alone} of ${rows}`);

  for (const [gain, what] of [[-30, 'the mixer 30 dB too quiet'], [15, 'the mixer 15 dB too hot, its peaks cut flat']]) {
    const song = gig('rock', { wet: 0, gain, seed }), s = score(song, play(song, [{ follow: true }])[0]);
    check(`rock with ${what}`, s.on >= 0.9 && s.beats >= 0.9, say(s));
  }

  const held = gig('rock', { wet: 0, seed }), [x, y] = play(held, [{}, { follow: true }], { late: 2 }).map((p) => score(held, p));
  check('rock with every reading two frames old, as a busy page hands them', y.on >= 0.9 && y.beats >= 0.9, `${say(y)} (the clock alone ${Math.round(x.on * 100)} and ${Math.round(x.beats * 100)})`);

  // Where the band stops dead nothing plays on: a beat or two, as the clock alone coasts.
  for (const style of ['rock', 'funk']) {
    const stop = gig(style, { bars: 20, wet: 0, noise: 0, rest: 12, seed });
    const [a, b] = play(stop, [{}, { follow: true }]).map((p) => p.filter((q) => q.at > stop.end + 0.5).length);
    check(`${style} stops dead: the plate stops with it`, b <= a + 2, `${b} presses in the twelve seconds after, ${a} by the clock alone`);
  }

  /*
    The band stops and somebody talks. A voice has a rhythm the grid half
    believes, and followed it presses the plate four times as often as the
    clock alone: the control is that, the same song with the passage's
    loudness taken out of the rule.
  */
  const talk = gig('rock', { bars: 20, noise: 0.2, talk: 30, seed });
  const heard = play(talk, [{}, { follow: true }, { follow: true, gate: false }, { trust: 0 }, { trust: 0, follow: true }]), [off, offFollow] = heard.slice(3);
  const [was, now, loose] = heard.map((p) => p.filter((q) => q.at > talk.end + 5).length);
  check('talking after the song presses the plate no more than it did', now <= was * 1.2 + 2, `${now} presses in half a minute, ${was} by the clock alone`);
  check('control: following through the talk would', loose >= was * 2, `${loose} presses`);

  check('with Beat Prediction at nothing, every press is the one it was', off.length > 20 && JSON.stringify(off) === JSON.stringify(offFollow), `${off.length} presses`);
}

/** Ten beats of half a second followed, then an onset `off` beats after one: how many presses it makes. */
function between(off, drum) {
  const c = new BeatClock();
  let n = 0;
  for (let t = 0; t < 7000; t += 10) {
    c.follow(t, 500, 0);
    const k = c.update(t, t === 5000 + Math.round(off * 50) * 10 ? t : null, TRUST, LEAD, drum);
    if (k.kick && t > 1000) n++;
  }
  return n;
}
if (!only) {
  const none = between(-10, true);
  check('a followed clock presses each beat once', none === 12, `${none} in six seconds of half-second beats`);
  check('a bass drum on the half beat is pressed as well', between(0.5, true) === none + 1 && between(0.66, true) === none + 1, 'straight and swung');
  check('a guitar there is not', between(0.5, false) === none);
  check('an echo a fifth of a beat late is not', between(0.2, true) === none && between(0.2, false) === none);
  check('the beat itself, heard late or early, is not pressed twice', between(0.1, true) === none && between(0.9, true) === none);

  const c = new BeatClock();
  c.follow(0, 430, 100);
  c.setExternal(0, { period: 600, beatAt: 0, seq: 1 });
  c.follow(0, 430, 100);
  check('a tempo from outside still wins', !c.following(0) && c.driven(0) && Math.abs(c.period - 600) < 1, `${c.period} ms a beat`);

  /*
    The hand-over, one thing at a time. A clock that has heard nothing takes
    up a grid of half-second beats at `up` ms, an onset having landed at
    `heard` (or not), and here is when it pressed.
  */
  const take = (up, heard) => {
    const k = new BeatClock(), out = [];
    for (let t = 1000; t < 3300; t += 10) {
      if (t >= up) k.follow(t, 500, 0);
      if (k.update(t, t === heard ? t : null, TRUST, LEAD).kick) out.push(t);
    }
    return out;
  };
  const and = take(1800, 1770), on = take(1520, 1500), late = take(1650, null);
  check('a drum on the "and" just before the grid is taken up does not cost the next beat', and.some((t) => Math.abs(t - 1920) < 15), and.join(' '));
  check('a beat just pressed is not pressed again', on.filter((t) => t < 1900).length === 1, on.join(' '));
  check('and a beat already gone by is not pressed late', late[0] === 1920, late.join(' '));

  // Let go at every moment of the beat, on a grid at every place: the beats heard until then, and only the "and" from then on.
  let stray = 0, ahead = 0;
  for (let grid = 0; grid < 500; grid += 50) for (let end = 6000; end < 6500; end += 50) {
    const k = new BeatClock();
    for (let t = 0; t < 8000; t += 10) {
      if (t < end) k.follow(t, 500, grid);
      const press = k.update(t, (t - grid) % 500 === (t > end ? 250 : 0) ? t : null, TRUST, LEAD);
      if (!press.predicted || t < end + 250) continue;
      ahead++;
      const into = (t + LEAD - grid) % 500;
      if (Math.min(into, 500 - into) > 75) stray++;
    }
  }
  check('let go, the clock is still on the beat it was following', ahead >= 5 && stray === 0, `${stray} of ${ahead} presses ahead of the sound off it`);

  const quit = new BeatClock();
  let more = 0;
  for (let t = 0; t < 4000; t += 10) { if (t < 1900) quit.follow(t, 500, 0); if (quit.update(t, null, t < 1900 ? TRUST : 0, LEAD).kick && t >= 1900) more++; }
  check('Beat Prediction put to nothing stops it on that frame', more === 0, `${more} presses after`);

  const tick = readFileSync('src/engine/frame/tick.ts', 'utf8');
  check('the frame tells the clock whether the onset was a drum', /^\s*const drum = kickAt === earReading\?\.onsets\?\.kick\?\.at;\s*kickRef\.current = beatClockRef\.current\.update\(nowMs, heardAt, trust, [^;]+, drum\);/m.test(tick));
  check('and hands it the grid\'s beat once the grid has heard the frame',
    /^ *barGridRef\.current\.update\(heard, songClockRef\.current\);[^]{0,600}^ *followBar\(beatClockRef\.current, barGridRef\.current, heard, currentAudioData\?\.passage, trust, nowMs, clockIsFixed\(\) \? nowMs - songClockRef\.current \* 1000 : 0\);/m.test(tick));
}

console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed === 0 ? 0 : 1);
