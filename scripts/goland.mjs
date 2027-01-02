/**
 * A Go that lands on the music (PLAN 10-go): `npm run goland`.
 *
 * What was asked. On a stage the operator presses Go when a hand is free, and
 * the look changes then, a sixteenth early or a beat late, never on the bar.
 * The room's Go On setting makes a Go wait for the next bar line, for four,
 * eight or sixteen of them, or for the song's next section (lib/goOnMusic.ts).
 * The plan's pass: a Go armed "on the bar" lands within one frame (16.7 ms at
 * 60) of the grid's one on `downbeat`'s songs, 20 of 20; "in 8 bars" lands on
 * the eighth one; "at the next section" lands within one bar of `shape`'s
 * section; and a Go with the default is today's Go.
 *
 * What this drives. The real ear (`BarGrid`, `SongShape`) hears the same made
 * songs `npm run downbeat` does, a reading a frame at 60. The waiting Go is
 * then played as the app plays it: `GoLander` asked at the pace `goAskEvery`
 * names, on a show clock that is not the readings' clock (it is offset, and
 * each frame is readable a few milliseconds after its time, a different few
 * each frame). Twice over: once with the plate answering at once (the plate
 * on the page's own thread), and once with every answer one ask old, which is
 * what a plate in a worker gives (`plateWorker.ts` answers an ask with the
 * answer to the ask before it). The second is the one that would be late by
 * a whole ask if the lander trusted the reading's age.
 *
 * What a landing is judged against. The grid's own one, worked out here from
 * the reading at the landing (the beat that fell, less its place in the bar,
 * and whole bars from there), not by the lander's own arithmetic. The distance
 * to the made song's true downbeat is printed beside it as information: that
 * distance is the ear's error, which `npm run downbeat` holds, and is not
 * this check's to hold twice.
 *
 * What it cannot see: the landing on a real plate, where the show clock, the
 * frame and the sound card are three devices. That reading is owed from a
 * Mac (docs/plan/needs/10-go-landing-on-a-real-plate.md).
 */
import { readFileSync } from 'node:fs';
import { analysePcm } from '../src/lib/audioFeatures.ts';
import { BarGrid } from '../src/lib/barGrid.ts';
import { SongShape } from '../src/lib/songShape.ts';
import { arrange, rng, SR } from './arrangement.mjs';
import {
  GoLander, GO_ON_OPTIONS, GO_GRACE_MS, GO_STALL_MS, barLines, fadeOnTheBar, goAskEvery, goHowLine, goOnBars, lineNear,
} from '../src/lib/goOnMusic.ts';
import { goWaitLine } from '../src/lib/goWait.ts';
import { DEFAULT_SETTINGS, GO_ON_MODES } from '../src/types.ts';
import { sanitizePatch } from '../src/lib/sanitizeSettings.ts';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const ms = (s) => `${(s * 1000).toFixed(1)} ms`;
const FRAME = 1 / 60;

// The songs and their sections, as `npm run downbeat` has them.
const CLUB = [{ kind: 'intro', bars: 4 }, { kind: 'verse', bars: 16 }, { kind: 'build', bars: 8 }, { kind: 'drop', bars: 16 }, { kind: 'breakdown', bars: 8 }, { kind: 'build', bars: 4 }, { kind: 'drop', bars: 16 }, { kind: 'outro', bars: 4 }];
const BAND = [{ kind: 'intro', bars: 4 }, { kind: 'verse', bars: 16 }, { kind: 'chorus', bars: 8 }, { kind: 'verse', bars: 8 }, { kind: 'breakdown', bars: 4 }, { kind: 'chorus', bars: 8 }, { kind: 'outro', bars: 4 }];
const SONGS = [
  { name: 'club 128', style: 'club', bpm: 128, seed: 1 },
  { name: 'band 110', style: 'band', bpm: 110, seed: 5 },
  { name: 'band 96', style: 'band', bpm: 96, seed: 6 },
  { name: 'club 90', style: 'club', bpm: 90, seed: 2 },
];

/** A song heard once: what the plate would answer at each frame. */
function hearSong(s) {
  const song = arrange({ bpm: s.bpm, sections: s.style === 'club' ? CLUB : BAND, style: s.style, seed: s.seed, chordBars: 1 });
  const readings = analysePcm(song.pcm, SR, 60);
  const grid = new BarGrid(), shape = new SongShape();
  const frames = [];
  for (const r of readings) {
    grid.update(r, r.time);
    shape.update(r, r.time);
    frames.push({ now: { ...shape.now }, bar: { ...grid.now } });
  }
  return { ...s, truth: song.truth, frames };
}

/*
  The show clock against the readings' clock. OFFSET is the two clocks'
  different zeros (the page has been open eleven minutes). Each frame is
  readable LAG after its time: the frame's own work, 1 to 6 ms, seeded so a
  run is the same run every time.
*/
const OFFSET_MS = 683211.4;
function plateOf(song, seed) {
  const r = rng(seed);
  const readable = song.frames.map((f) => f.now.time * 1000 + OFFSET_MS + 1 + 5 * r());
  let k = 0;
  // The newest frame readable at `showMs`; null before the first.
  return (showMs) => {
    while (k + 1 < readable.length && readable[k + 1] <= showMs) k++;
    while (k > 0 && readable[k] > showMs) k--;
    return readable[k] <= showMs ? song.frames[k] : null;
  };
}

/**
 * One Go, from the press to the landing, played as `useLookFades` plays it:
 * ask, and ask again at the pace `goAskEvery` names. `stale` answers each
 * ask with the answer to the one before it. Returns the landing on the
 * song's clock, or null if it never landed.
 */
function play(song, mode, pressAt, { stale, seed }) {
  const read = plateOf(song, seed);
  const end = song.frames[song.frames.length - 1].now.time;
  let showMs = pressAt * 1000 + OFFSET_MS;
  const lander = new GoLander(mode, showMs);
  let before = null;
  for (let i = 0; i < 200000; i++) {
    const fresh = read(showMs);
    const heard = stale ? before : fresh;
    before = fresh;
    const plan = lander.hear(heard, showMs);
    if (plan.fire) return { at: (showMs - OFFSET_MS) / 1000, how: plan.how, barMs: plan.barMs, frame: read(showMs) };
    showMs += goAskEvery(plan, showMs);
    if ((showMs - OFFSET_MS) / 1000 > end) return null;
  }
  return null;
}

/** The grid's one nearest `t`, from a reading, worked here and not by the lander. */
function gridOne(bar, t) {
  if (bar.place === null || bar.beatAt === null || !(bar.period > 0)) return null;
  const whole = bar.period * bar.beats;
  const first = bar.beatAt - bar.place * bar.period;
  return { at: first + Math.round((t - first) / whole) * whole, whole, first };
}
const nearest = (list, t) => list.reduce((b, x) => (Math.abs(x - t) < Math.abs(b - t) ? x : b), list[0]);

console.log('\n— The default is today\'s Go —');
{
  check('Go On is Now out of the box', DEFAULT_SETTINGS.goOn === 'now', `default "${DEFAULT_SETTINGS.goOn}"`);
  check('every way to land has a button, and no button without one', GO_ON_OPTIONS.length === GO_ON_MODES.length && GO_ON_MODES.every((m) => GO_ON_OPTIONS.some(([v]) => v === m)), GO_ON_OPTIONS.map(([v, l]) => `${v}=${l}`).join(' '));
  const kept = GO_ON_MODES.every((m) => sanitizePatch({ goOn: m }).goOn === m);
  const junk = sanitizePatch({ goOn: 'on the moon' }).goOn;
  check('a saved show keeps its Go On, and a word that is not one is dropped', kept && junk === undefined, `kept ${kept}, "on the moon" → ${junk}`);
  const now = new GoLander('now', 1000).hear(null, 1000);
  check('a lander asked for Now lands at once and claims nothing', now.fire && now.how === 'none');
  /*
    With Now the app must not so much as make a lander: the Go is the same
    call it was. That is in the hook, which this harness cannot run (it is a
    React hook on a live plate), so it is held by its text: the line that
    sends the look at once stands before the first line that waits.
  */
  const src = readFileSync('src/app/useLookFades.ts', 'utf8');
  const nowLine = src.indexOf("if (mode === 'now' || next.sequence) { sendLook(next, seconds); return; }");
  const firstWait = Math.min(...['new GoLander', 'showInterval(ask', 'setGoWait({'].map((w) => src.indexOf(w, src.indexOf('const landLook'))));
  check('with Now the look is sent before anything that waits is made', nowLine > 0 && firstWait > nowLine, `sends at ${nowLine}, first wait at ${firstWait}`);
  check('every Go that does not wait drops a look that was waiting', /const sendLook = useCallback\(\(next: ArmedLook, seconds: number\) => \{\n\s+stopLanding\(\);/.test(src));
}

const heard = SONGS.map(hearSong);

for (const stale of [false, true]) {
  const path = stale ? 'a plate in a worker (each answer one ask old)' : 'a plate that answers at once';
  console.log(`\n— On the bar: ${path} —`);
  const r = rng(stale ? 77 : 33);
  const errs = [], truthErrs = [], waits = [];
  let fellBack = 0, lost = 0, tries = 0, early = 0;
  // Presses anywhere in each song past its eighth bar, until twenty landed on a one.
  for (let n = 0; errs.length < 20 && n < 400; n++) {
    const song = heard[n % heard.length];
    const bar = song.truth.bar;
    const end = song.frames[song.frames.length - 1].now.time;
    const pressAt = 8 * bar + r() * (end - 12 * bar);
    tries++;
    const got = play(song, 'bar', pressAt, { stale, seed: 1000 + n });
    if (!got) { lost++; continue; }
    if (got.how !== 'one') { fellBack++; continue; }
    const one = got.frame ? gridOne(got.frame.bar, got.at) : null;
    if (!one) { fellBack++; continue; }
    if (got.at < pressAt) early++;
    errs.push(got.at - one.at);
    truthErrs.push(got.at - nearest(song.truth.downbeats, got.at));
    waits.push((got.at - pressAt) / bar);
  }
  const worst = Math.max(...errs.map(Math.abs));
  const within = errs.filter((e) => Math.abs(e) <= FRAME).length;
  check('20 of 20 Gos land within a frame of the grid\'s one', errs.length === 20 && within === 20,
    `${within} of ${errs.length} within ${ms(FRAME)}; worst ${ms(worst)}, earliest ${ms(Math.min(...errs))}, latest ${ms(Math.max(...errs))}`);
  check('none waits longer than a bar and a frame, and none lands before its press', Math.max(...waits) <= 1 + FRAME / 1.8 && early === 0 && lost === 0,
    `longest wait ${Math.max(...waits).toFixed(2)} bars, shortest ${Math.min(...waits).toFixed(2)}; ${lost} never landed`);
  const sortedT = truthErrs.map(Math.abs).sort((a, b) => a - b);
  console.log(`       from the made songs' true downbeats: median ${ms(sortedT[10])}, worst ${ms(sortedT[19])} (the ear's error, held by npm run downbeat)`);
  console.log(`       ${tries} presses: ${errs.length} on the one, ${fellBack} where the ear did not know the one and said so`);
}

console.log('\n— In four, eight and sixteen bars —');
for (const mode of ['bars4', 'bars8', 'bars16']) {
  const want = goOnBars(mode);
  const r = rng(200 + want);
  const counts = [], errs = [];
  let n = 0;
  for (let k = 0; counts.length < 6 && k < 120; k++) {
    const song = heard[k % heard.length];
    const bar = song.truth.bar;
    const end = song.frames[song.frames.length - 1].now.time;
    const pressAt = 8 * bar + r() * Math.max(bar, end - (12 + want) * bar);
    // A press within a sixteenth of a true downbeat could count that bar either way; not a fair question.
    if (Math.abs(pressAt - nearest(song.truth.downbeats, pressAt)) < bar / 16) continue;
    n++;
    const got = play(song, mode, pressAt, { stale: k % 2 === 1, seed: 3000 + k });
    if (!got || got.how !== 'one' || !got.frame) continue;
    const one = gridOne(got.frame.bar, got.at);
    if (!one) continue;
    // Ones of the grid after the press, up to and with the landing one.
    const after = Math.round((one.at - one.first) / one.whole) - Math.floor((pressAt - one.first) / one.whole);
    counts.push(after);
    errs.push(Math.abs(got.at - one.at));
  }
  check(`"${mode}" lands on the ${want}${want === 4 ? 'th' : 'th'} one after the press`, counts.length === 6 && counts.every((c) => c === want) && Math.max(...errs) <= FRAME,
    `ones counted ${counts.join(', ')}; worst ${ms(Math.max(...errs))} from that one (${n} presses)`);
}

console.log('\n— At the next section —');
{
  let tried = 0, good = 0, lined = 0, onLine = 0;
  const lines = [];
  for (const song of heard) {
    const bar = song.truth.bar;
    // Where the ear's own section changes, past the song's opening.
    const turns = [];
    for (let i = 1; i < song.frames.length; i++) {
      const a = song.frames[i - 1].now, b = song.frames[i].now;
      if (b.time > 6 * bar && (a.section !== b.section || a.lastDrop !== b.lastDrop)) turns.push({ at: b.time, to: b.section, drop: a.lastDrop !== b.lastDrop });
    }
    // One press two bars before each, unless another turn falls inside those two bars.
    for (let i = 0; i < turns.length; i++) {
      const pressAt = turns[i].at - 2 * bar;
      if (i > 0 && turns[i - 1].at >= pressAt - 0.1) continue;
      tried++;
      const got = play(song, 'section', pressAt, { stale: tried % 2 === 1, seed: 5000 + tried });
      const late = got ? got.at - turns[i].at : NaN;
      // Not a drop: it took a bar line, so it is within a frame of one of the grid's.
      // Against the grid's lines as it last had them: over a breakdown the
      // ear can stop trusting its beat for a moment, and the lander keeps
      // the count it had, as a player does.
      let g = null, back = 0;
      for (let f = got?.frame ? song.frames.indexOf(got.frame) : -1; f >= 0 && back < 4 * 60 && !g; f--, back++) g = barLines(song.frames[f].bar);
      const off = g && got ? got.at - lineNear(g, got.at) : NaN;
      const drop = turns[i].drop;
      if (!drop) { lined++; if (Math.abs(off) <= FRAME) onLine++; }
      const ok = !!got && got.how === 'section' && late >= -FRAME && late <= bar + FRAME;
      if (ok) good++;
      const truth = nearest(song.truth.sections.map((x) => x.start), turns[i].at);
      lines.push(`       ${song.name}: the ear hears ${drop ? 'a drop' : `"${turns[i].to}"`} at ${turns[i].at.toFixed(2)} s, ${(turns[i].at - truth).toFixed(2)} s from the made song's own section; the look lands ${Number.isFinite(late) ? `${late.toFixed(2)} s` : 'never'} after${drop ? '' : `, ${Number.isFinite(off) ? ms(off) : 'no way to tell how far'} from a bar line${back > 1 ? ` (the ear's last, ${((back - 1) / 60).toFixed(2)} s before)` : ''}`}`);
    }
  }
  check('a Go armed for the next section lands within a bar of the ear hearing one', tried >= 6 && good === tried, `${good} of ${tried}`);
  check('a drop is taken where it is heard, and any other section on a bar line', lined >= 4 && onLine === lined, `${onLine} of ${lined} that were not drops are within ${ms(FRAME)} of a line; ${tried - lined} drops`);
  for (const l of lines.slice(0, 12)) console.log(l);
}

console.log('\n— When the ear is unsure, and when there is nothing to hear —');
{
  /*
    Readings made by hand: a steady beat at 120 whose place in the bar is
    known, half known, or unknown, in four and in other bars. The plate is
    read every 4 ms here so the landing can be told to the millisecond.
  */
  const beat = 0.5;
  const reading = (t, over) => {
    const fell = Math.floor(t / beat + 1e-9);
    const bar = { period: beat, beatAt: fell * beat, place: fell % 4, half: fell % 2, beatConfidence: 0.6, beats: 4, heavy: 0, weighed: null, barConfidence: 0.5, ...over(fell) };
    return { now: { section: 'steady', lastDrop: null, time: t }, bar };
  };
  const run = (mode, pressAt, over, { until = 40, read = reading } = {}) => {
    const lander = new GoLander(mode, pressAt * 1000 + 50000);
    for (let t = pressAt; t < until; t += 0.004) {
      const plan = lander.hear(read(t, over), t * 1000 + 50000);
      if (plan.fire) return { at: t, how: plan.how };
    }
    return null;
  };
  const known = run('bar', 10.13, () => ({}));
  check('the one known: on the one', known?.how === 'one' && Math.abs(known.at - 12) < 0.006, `pressed at 10.13 s, lands at ${known?.at.toFixed(3)} s (the one is at 12)`);
  const strong = run('bar', 10.13, () => ({ place: null }));
  check('only strong and weak known: on the next strong beat, and says so', strong?.how === 'strong' && Math.abs(strong.at - 11) < 0.006 && goHowLine('strong') === 'Landed on a strong beat', `lands at ${strong?.at.toFixed(3)} s (strong beats at 10, 11, 12)`);
  const onBeat = run('bar', 10.13, () => ({ place: null, half: null }));
  check('neither known: on the next beat, and says so', onBeat?.how === 'beat' && Math.abs(onBeat.at - 10.5) < 0.006, `lands at ${onBeat?.at.toFixed(3)} s`);
  const three = run('bar', 10.13, (fell) => ({ beats: 3, place: fell % 3 }));
  check('a bar of three is three beats long', three?.how === 'one' && Math.abs(three.at - 10.5) < 0.006, `lands at ${three?.at.toFixed(3)} s (ones every 1.5 s)`);
  const five = run('bars4', 10.13, (fell) => ({ beats: 5, place: fell % 5 }));
  check('and four bars of five are twenty beats', five?.how === 'one' && Math.abs(five.at - 20) < 0.006, `lands at ${five?.at.toFixed(3)} s (ones every 2.5 s: 12.5, 15, 17.5, 20)`);
  const threeUnsure = run('bar', 10.13, () => ({ beats: 3, place: null }));
  check('in three with the one unknown there is no strong beat to claim', threeUnsure?.how === 'beat', `how "${threeUnsure?.how}"`);
  const late = run('bar', 10.13, (fell) => ({ beatAt: (fell - 3) * beat, place: (fell - 3 + 400) % 4, half: (fell - 3 + 400) % 2 }));
  check('a beat reported a beat and a half late still finds the line ahead', late?.how === 'one' && Math.abs(late.at - 12) < 0.006, `lands at ${late?.at.toFixed(3)} s`);
  // The grid moves its lines 40 ms mid-wait: the Go follows, and counts each bar once.
  const moved = run('bars4', 10.13, (fell) => ({}), { read: (t, over) => {
    const shift = t > 13 ? 0.04 : 0;
    const x = reading(t - shift, over);
    return { now: { ...x.now, time: t }, bar: { ...x.bar, beatAt: x.bar.beatAt + shift } };
  } });
  check('lines that move 40 ms while it waits are followed, each bar counted once', moved?.how === 'one' && Math.abs(moved.at - 18.04) < 0.006, `lands at ${moved?.at.toFixed(3)} s (12, 14.04, 16.04, 18.04)`);
  const unsure = run('bar', 10.13, () => ({ beatConfidence: 0.05 }));
  check('a beat the ear does not trust is no beat', unsure?.how === 'none' && unsure.at - 10.13 >= GO_GRACE_MS / 1000 - 0.005 && unsure.at - 10.13 < GO_GRACE_MS / 1000 + 0.03, `goes ${ms((unsure?.at ?? 0) - 10.13)} after the press, claiming nothing`);
  const silent = run('bars8', 10.13, () => ({ period: 0, beatAt: null, place: null, half: null }));
  check('no tempo: it goes after the grace, and leaves no mark', silent?.how === 'none' && silent.at - 10.13 < GO_GRACE_MS / 1000 + 0.03 && goHowLine('none') === '', `goes ${ms((silent?.at ?? 0) - 10.13)} after the press`);
  const noPlate = run('bar', 10.13, () => ({}), { read: () => null });
  check('no plate to ask: it goes after the grace', noPlate?.how === 'none' && noPlate.at - 10.13 < GO_GRACE_MS / 1000 + 0.03, `goes ${ms((noPlate?.at ?? 0) - 10.13)} after the press`);
  // The show pauses half a beat into an eight-bar wait: the readings stand still.
  const paused = run('bars8', 10.13, () => ({}), { read: (t, over) => reading(Math.min(t, 11.2), over) });
  check('readings that stand still: it goes after two seconds, not never', paused?.how !== undefined && Math.abs(paused.at - 11.2 - GO_STALL_MS / 1000) < 0.02, `goes ${((paused?.at ?? 0) - 11.2).toFixed(2)} s after they stopped`);
  const waitedSection = run('section', 10.13, () => ({}), { until: 30 });
  check('a section that never comes: the Go keeps waiting (a second Go sends it)', waitedSection === null);
  // The section turns at 14.3 s, off the bar; the ones are at 14 and 16.
  const turn = (t, over) => { const x = reading(t, over); return { ...x, now: { ...x.now, section: t >= 14.3 ? 'build' : 'steady' } }; };
  const onLineAfter = run('section', 10.13, () => ({}), { read: turn });
  check('a section heard mid-bar is taken on the next one', onLineAfter?.how === 'section' && Math.abs(onLineAfter.at - 16) < 0.006, `heard at 14.3 s, lands at ${onLineAfter?.at.toFixed(3)} s`);
  const noTempoTurn = run('section', 10.13, () => ({ period: 0, beatAt: null, place: null, half: null }), { read: turn });
  check('and with no tempo, where it is heard', noTempoTurn?.how === 'section' && Math.abs(noTempoTurn.at - 14.3) < 0.006, `lands at ${noTempoTurn?.at.toFixed(3)} s`);
  const dropAt = run('section', 10.13, () => ({}), { read: (t, over) => { const x = reading(t, over); return { ...x, now: { ...x.now, lastDrop: t >= 14.3 ? 14.3 : null } }; } });
  check('a drop is taken at once', dropAt?.how === 'section' && Math.abs(dropAt.at - 14.3) < 0.006, `lands at ${dropAt?.at.toFixed(3)} s`);
  /*
    The first answer after the press is an old one: a plate nobody had asked
    for a minute still holds the shape it last made, a minute back and in
    another section, and only the second answer is the song as it stands.
    Taken as where the song is, the old one made the very next reading "the
    next section" and the look went up four milliseconds after the press,
    claiming the song. The section really turns at 104.3 s; the ones are at
    104 and 106.
  */
  const oldFirst = (turnAt) => {
    let asked = 0;
    return (t, over) => {
      asked += 1;
      if (asked === 1) { const x = reading(40, over); return { ...x, now: { ...x.now, section: 'intro', lastDrop: 31.5 } }; }
      const x = reading(t, over);
      return { ...x, now: { ...x.now, section: turnAt !== null && t >= turnAt ? 'build' : 'steady' } };
    };
  };
  const staleSection = run('section', 100.13, () => ({}), { until: 130, read: oldFirst(104.3) });
  check('a first answer a minute old is not where the song is: the section Go waits for the real one', staleSection?.how === 'section' && Math.abs(staleSection.at - 106) < 0.006, `pressed at 100.13 s, the first answer from 40 s; lands at ${staleSection?.at.toFixed(3)} s`);
  const staleNever = run('section', 100.13, () => ({}), { until: 130, read: oldFirst(null) });
  check('and with no section after it, it keeps waiting', staleNever === null, staleNever ? `landed at ${staleNever.at.toFixed(3)} s` : 'still waiting at 130 s');
  const staleBar = run('bar', 100.13, () => ({}), { until: 130, read: oldFirst(null) });
  check('a Go on the bar after an old first answer still takes the next one', staleBar?.how === 'one' && Math.abs(staleBar.at - 102) < 0.006, `lands at ${staleBar?.at.toFixed(3)} s`);
}

console.log('\n— The fade ends on the music too —');
{
  const rows = [
    // seconds, bpm, beats, want seconds, in words
    [2, 120, 4, 2, 'one bar at 120'], [4, 120, 4, 4, 'two bars'], [1, 120, 4, 1, 'two beats'], [8, 120, 4, 8, 'four bars'],
    [2, 100, 4, 2.4, 'one bar at 100'], [8, 100, 4, 7.2, 'three bars'], [1, 100, 4, 1.2, 'two beats'],
    [2, 90, 3, 2, 'one bar of three at 90'], [0, 120, 4, 0, 'a cut stays a cut'],
  ];
  const bad = rows.filter(([s, bpm, beats, want]) => Math.abs(fadeOnTheBar(s, (60000 / bpm) * beats, 60000 / bpm) - want) > 1e-9);
  check('the fade moves to whole bars, or whole beats under a bar', bad.length === 0, rows.map(([s, bpm, , want]) => `${s} s at ${bpm} → ${want} s`).join('; '));
  check('with no tempo the seconds are the seconds', fadeOnTheBar(2, 0, 0) === 2 && fadeOnTheBar(4, 2000, 0) === 4);
  const w = (mode, left, how) => goWaitLine({ lookId: 'a', itemId: null, name: 'A', mode, progress: 0.5, left, how });
  check('what the desk says while it waits', w('bar', 1, 'one') === 'on the next bar' && w('bars8', 5, 'one') === 'in 5 bars' && w('section', 0, 'none') === 'at the next section' && w('bar', 1, 'strong') === 'on the next strong beat' && w('bar', 1, 'beat') === 'on the next beat',
    [w('bar', 1, 'one'), w('bars8', 5, 'one'), w('section', 0, 'none'), w('bar', 1, 'strong'), w('bar', 1, 'beat')].join(' / '));
  check('barLines names no line without a tempo', barLines({ period: 0, beatAt: null, place: null, half: null, beatConfidence: 0, beats: 4, heavy: 0, weighed: null, barConfidence: 0 }) === null && barLines(null) === null);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
