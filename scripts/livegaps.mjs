/**
 * Does the show know a live band has stopped? (PLAN 14z-17, 14z-16)
 *
 *   npm run livegaps                 the whole check, about twenty seconds
 *   npm run livegaps -- --list       and every event it heard, part by part
 *
 * What was wrong: between a band's songs somebody talks, a bass is tuned, a
 * foot taps the pedal, and the show took it for music. On four recorded
 * concerts that was 92 breakdowns and 38 drops in 95 gaps, each a big move on
 * the wall with nobody playing, and 56 of 64 next songs were not heard to
 * start. `src/lib/bandStopped.ts` says why and what was done.
 *
 * No recording can live here, so the night is made (`liveroom.mjs`'s `night`):
 * four songs, two of them with a real breakdown and a real drop, the last one
 * eight decibels quieter than the rest, and three gaps of what people do
 * between songs at the levels the concerts had them. It is heard twice, from
 * the mixer and in a hall with a crowd, by the app's own ear, and each
 * hearing is read twice: as a live source, and as a record.
 *
 * The record's reading is the control and a promise in one. It must still be
 * full of false events, or the night is too easy to show anything; and it must
 * be, event for event, what the show heard before any of this was written
 * (`BEFORE`, printed by this night on the commit before), because a record is
 * to behave as it always has.
 *
 * What it does not measure: a real band (the ten concerts are where that was
 * read, and the plan's log has the table); a song far quieter than the night
 * so far. Eight decibels down a song starts on time and keeps its drop, as
 * here, but its breakdown, lower again, is taken for a stop and the band's
 * return from it for a new song (this night's last song does both, with
 * `--list`; on ten concerts a start came inside a song four times in 1,050
 * minutes, and four times before this too), and sixteen down in a noisy hall it can take
 * a minute, the ear finding few kicks there to learn the new level by.
 * Learning on fewer kicks or on any beat was tried on the concerts and let
 * the talk back in, 12 to 48 breakdowns for 10. Nor: a drum or a string between songs
 * as loud as in them, which still reads as the band; and a record played to a
 * microphone, which is heard as a stage and loses some of its quiet middles.
 */
import { readFileSync } from 'node:fs';
import { night } from './liveroom.mjs';
import { SR } from './arrangement.mjs';
import { SongEar } from '../src/lib/songTrack.ts';
import { SongShape } from '../src/lib/songShape.ts';
import { SongBoundary } from '../src/lib/songBoundary.ts';
import { BandStopped, LiveSongStart } from '../src/lib/bandStopped.ts';
import { EarWorkletReadings } from '../src/lib/earWorkletReadings.ts';
import { wireReading } from '../src/engine/messages.ts';

const FPS = 60;
/** How long after a song's first beat its start may be called, and how near its moment an event must be (s). */
const START_S = 8, NEAR_S = 3;
/** A breakdown is called after four seconds of one, so this long after it begins at the latest (s). */
const BREAK_LATE_S = 9;

let passed = 0, failed = 0;
const check = (what, ok, saw = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok  ' : ' FAIL'} ${what}${saw ? ` — ${saw}` : ''}`);
};

const SHAPED = [{ kind: 'verse', bars: 10 }, { kind: 'breakdown', bars: 8 }, { kind: 'chorus', bars: 10 }];
const NIGHT = [
  { song: 'rock' },
  { gap: [['talk', 10, -16], ['tuning', 12, -15], ['talk', 8, -18]] },
  { song: SHAPED },
  { gap: [['guitar', 9, -17], ['foot', 12, -14], ['talk', 9, -15]] },
  { song: 'funk' },
  // A last chord rung on after the bass has stopped, and a shout: each looks like a breakdown for a moment.
  // (A guitar alone for the four seconds a breakdown takes to call is one, and nothing could say otherwise yet.)
  { gap: [['guitar', 2.5, -6], ['tuning', 9, -15], ['talk', 8, -17], ['talk', 2, -8], ['talk', 4, -17], ['foot', 6, -15]] },
  { song: SHAPED, db: -8 },
];

/** What the show heard of this night before a live source was told apart. */
const BEFORE = {
  'from the mixer': 'b70.3 s77.9 b90.1 d96.5 b122.1 d133.1 b158.7 s167.8 b179.8 d185.0 b259.3 s268.5 b269.0 d281.1 s288.3 b312.9 d323.9',
  'in the room': 'd77.1 s77.9 b89.8 d96.5 b122.5 d133.1 b158.8 s167.8 b179.9 d185.0 s268.5 b269.0 d281.2 s288.8 b313.2 d323.9',
};

const LETTER = { build: 'u', drop: 'd', breakdown: 'b', start: 's' };
const list = (ev) => ev.map((e) => `${LETTER[e.kind]}${e.at.toFixed(1)}`).join(' ');

/** The night through the app's ear once, and read as a live source and as a record. */
function hear({ pcm }) {
  const ear = new SongEar(pcm, SR, FPS);
  const reads = [true, undefined].map((live) => ({ live, shape: new SongShape(), fell: new SongBoundary(), stage: new LiveSongStart(), ev: [] }));
  for (let i = 0; i < ear.frames; i++) {
    const f = ear.next().features;
    for (const r of reads) {
      if (r.live) f.live = true; else delete f.live;
      for (const e of r.shape.update(f, f.time)) r.ev.push({ kind: e.kind, at: e.at });
      // As `useSongChange` has it, which is read from the source below.
      const fell = r.fell.update({ time: f.time, levelDb: f.db[0], hit: f.onsets.kick.hit || f.onsets.level.hit });
      const start = f.live ? r.stage.update(f, fell) : fell;
      if (start) r.ev.push({ kind: 'start', at: start.at });
    }
  }
  return reads.map((r) => r.ev);
}

for (const [where, how] of [['from the mixer', { wet: 0, noise: 0.02 }], ['in the room', { wet: 0.9, noise: 0.05 }]]) {
  const made = night(NIGHT, how), [live, record] = hear(made), { parts } = made;
  const songs = parts.filter((p) => p.song), gaps = parts.filter((p) => !p.song);
  const within = (ev, kind, a, b) => ev.filter((e) => e.kind === kind && e.at >= a && e.at <= b);
  // A gap's own events: from two seconds in, the last chord still ringing until then, to half a second before the next song.
  const inGaps = (ev, kind) => gaps.reduce((n, g) => n + within(ev, kind, g.from + 2, g.to - 0.5).length, 0);
  if (process.argv.includes('--list')) for (const p of parts) console.log(`      ${p.song ? 'song' : ' gap'} ${p.from.toFixed(0)}-${p.to.toFixed(0)}  live ${list(live.filter((e) => e.at >= p.from && e.at < p.to + 1)) || '-'}  record ${list(record.filter((e) => e.at >= p.from && e.at < p.to + 1)) || '-'}`);

  const was = { b: inGaps(record, 'breakdown'), d: inGaps(record, 'drop'), s: inGaps(record, 'start') };
  check(`${where}: no breakdown while nobody plays`, inGaps(live, 'breakdown') === 0, `${inGaps(live, 'breakdown')} in three gaps, ${was.b} read as a record`);
  check(`${where}: no drop while nobody plays`, inGaps(live, 'drop') === 0, `${inGaps(live, 'drop')}, ${was.d} as a record`);
  // The first gap is where the rule learns this is a stage; until it has, a silence and a voice are a new song, as on a record.
  const early = within(live, 'start', gaps[1].from + 2, gaps[2].to - 0.5).filter((e) => !songs.some((s) => e.at >= s.from - 0.5 && e.at <= s.to)).length;
  check(`${where}: once the first gap has shown it a stage, no song starts on talk or tuning`, early === 0 && inGaps(live, 'start') <= 1, `${inGaps(live, 'start')} in the night, ${was.s} as a record`);
  check(`control, ${where}: read as a record the gaps are full of them`, was.b >= 2 && was.d >= 1 && was.s >= 2);

  const begun = (ev) => songs.slice(1).filter((s) => within(ev, 'start', s.from - 0.5, s.from + START_S).length === 1);
  check(`${where}: each next song is heard to start, once, the quieter one too`, begun(live).length === 3, `${begun(live).map((s) => (within(live, 'start', s.from - 0.5, s.from + START_S)[0].at - s.from).toFixed(1)).join(' and ')} s in; ${begun(record).length} as a record`);
  check(`${where}: and none of the three loud ones starts in the middle of itself`, songs.slice(0, 3).every((s) => within(live, 'start', s.from + START_S, s.to).length === 0));

  const saidAt = (e, t, what) => (e.length ? `${(e[0].at - t).toFixed(1)} s after ${what}` : 'not heard');
  const [, down] = songs[1].sections, b = within(live, 'breakdown', down.start, down.start + BREAK_LATE_S);
  check(`${where}: a song keeps its own breakdown`, b.length === 1, saidAt(b, down.start, 'the drums leave'));
  for (const [s, whose] of [[songs[1], 'its drop'], [songs[3], 'the drop of a song 8 dB quieter']]) {
    const back = s.sections[2].start, d = within(live, 'drop', back - 0.5, back + NEAR_S);
    check(`${where}: and ${whose}`, d.length === 1, saidAt(d, back, 'they return'));
  }
  const more = songs.flatMap((s) => s.sections.length ? [] : live.filter((e) => e.kind !== 'start' && e.at > s.from + 2 && e.at < s.to));
  check(`${where}: a song with no breakdown has none`, more.length === 0, list(more));
  check(`${where}: a record is heard as it was before, event for event`, list(record) === BEFORE[where], list(record) === BEFORE[where] ? `${record.length} events` : `\n      now    ${list(record)}\n      before ${BEFORE[where]}`);
}

/*
  The memory by itself, on readings made by hand: a band at -20 dB, then one
  sixteen under it. With a beat that is a quieter song, and what is over the
  line (3 dB) is learned in some six seconds. Without one it is talk, and a
  most of a minute of it is still not the band: half the concerts' gaps were
  under 15 s.
*/
function under(seconds, beat) {
  const band = new BandStopped(), r = { time: 0, db: [0, 0], onsets: { kick: { at: null } } };
  let back = null;
  for (let i = 0; i < (60 + seconds) * FPS; i++) {
    const on = i >= 60 * FPS;
    r.time = i / FPS;
    r.db[0] = r.db[1] = on ? -36 : -20;
    if (i % (FPS / 2) === 0 && (beat || !on)) r.onsets.kick.at = r.time;
    band.update(r);
    if (on && band.down) back = null; else if (on && r.time > 62) back ??= r.time - 60;
  }
  return back;
}
const learned = under(60, true), forgot = under(50, false);
check('a quieter song with a beat is learned in seconds', learned !== null && learned > 4 && learned < 10, `16 dB down, ${learned?.toFixed(1)} s`);
check('and fifty seconds with none are still not the band', forgot === null, forgot === null ? '' : `taken for it after ${forgot.toFixed(0)} s`);

/*
  And that it lets go, for a show with no drops left in it is worse than one
  too many. A song with a kick only every second and a half, so the beat
  teaches it nothing: the input is turned down, by 25 dB and by 12, or a
  second of feedback screams 18 dB over the band. How long until the band is
  the band again and its low end may be a drop?
*/
function deaf(after, screamS = 0) {
  const band = new BandStopped(), r = { time: 0, db: [0, 0], onsets: { kick: { at: null } } };
  let last = 0;
  for (let i = 0; i < 400 * FPS; i++) {
    const t = r.time = i / FPS, since = t - 60;
    r.db[0] = r.db[1] = since < 0 ? -20 : since < screamS ? -2 : -20 + after;
    if (i % (1.5 * FPS) === 0) r.onsets.kick.at = t;
    band.update(r);
    if (since > screamS + 3 && (band.down || !band.lowEnd(r.db[1]))) last = since;
  }
  return last;
}
for (const [what, s, most] of [['the input turned down 25 dB', deaf(-25), 65], ['and by 12', deaf(-12), 65], ['a second of feedback', deaf(0, 1), 0]]) {
  check(`${what} ${most ? 'holds the drops back a minute at most' : 'holds nothing back'}`, s <= most, `${s.toFixed(0)} s`);
}
const stage = new LiveSongStart(), odd = { time: 0, db: [-20, -20], onsets: { kick: { at: null, hit: true }, level: { hit: true } } };
let late = 0;
for (const [from, to, db] of [[0, 60, -20], [60, 68, -45], [100, 130, -20]]) for (let t = from; t < to; t += 1 / FPS) { odd.time = t; odd.db[0] = odd.db[1] = db; if (stage.update(odd, null)) late++; }
check('a feed that stops and comes back is another feed, not the band returning', late === 0, `${late} starts`);

/*
  Who says it is live. The worklet's readings go three ways (the page, a plate
  in a worker, the Mac's helper) and all three are made by this one reader; the
  reading then crosses to the plate as `wireReading`'s copy.
*/
const posted = (at) => ({ t: at, hops: 1, reading: { ...new SongEar(new Float32Array(SR), SR, FPS).next().features, time: at } });
const said = [true, false].map((mic) => { const r = new EarWorkletReadings(); r.receive(posted(1), 1, mic); return wireReading(r.take()).live; });
check('the worklet\'s reading says whether it came from a microphone, and the plate is told', said[0] === true && said[1] === false, said.join(' and '));
const source = (p) => readFileSync(p, 'utf8');
check('so does the page\'s own ear when there is no worklet', /^ *if \(!clocked\) reading\.live = room;$/m.test(source('src/hooks/useAudioAnalyzer.ts')));
check('and the app calls only the microphone and the audio interface live', /^ *audioSource === 'microphone',$/m.test(source('src/App.tsx')));
check('a new look on a new song asks the rule for its source',
  /const fell = boundary\.current\.update\([^;]+;\s*if \(!f\.live\) stage\.current\.reset\(\);\s*const start = f\.live \? stage\.current\.update\(f, fell\) : fell;/.test(source('src/hooks/useSongChange.ts')));

console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed === 0 ? 0 : 1);
