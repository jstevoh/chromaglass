#!/usr/bin/env node
/**
 * Does the plate's biggest press land where this style's weight falls?
 *
 *   npm run barweight                  every style, steady and with a drummer's drift
 *   npm run barweight -- waltz         the styles named
 *   npm run barweight -- --owed=a,b    styles whose owed lines are printed as owed
 *
 * A style named in `--owed=` is still run, and what it is owed is a list of
 * lines as they read today, not the style (`scripts/barweight.owed.json`, by
 * style, tempo and line, each with the numbers it printed when it was owed).
 * A line on the list prints as `owed` while it is red in that same way. It
 * fails the run once it passes, so it comes off the list when the ear learns
 * it, and it fails the run when it is red with other numbers, because a red
 * line has no floor of its own: an ear that pressed nothing in five-four
 * could start pressing every kick and the line would be as red as before. A
 * line that is not on the list fails as in any other style. Owing the whole
 * style held nothing: with dembow's weight planted on the wrong beat two of
 * its passing lines went red and the run still passed (the review of 57-36).
 * The songs are made from a seed and the ear is arithmetic, so the numbers
 * are the same on every machine. The flag is read
 * strictly, because each way of misreading it ran less than was asked without
 * saying so: a name that is not a style, a style with nothing on the list, an
 * owed style that is not in the run, an empty name (`--owed=a, b` reaches the
 * program as `--owed=a,` and a style `b` to run alone) and any other flag
 * exit 2.
 *
 * PLAN 57-33 / 57-36. The accent used to press hardest on the one in every song,
 * and the grid counted every song in four. The owner asked about other time
 * signatures and about music that leans somewhere else, reggae first. So this
 * plays one song in each of the fifteen styles of `scripts/rhythmstyles.mjs`,
 * whose bars are known to the sample, twice: on a click, and with its tempo
 * wandering three per cent either way, as a band without one does. The six
 * added by 57-36 (`five-four`, `seven-eight`, `samba`, `dembow`,
 * `drum-and-bass`, `slow-six-eight`) wait in `--owed=` in `scripts/checks.json`
 * until the ear learns them. It drives the real ear and
 * the real accent as the render loop does (`Accent.kick` at each kick, with
 * the setting at 1), and asks of everything after the first twenty seconds:
 *
 *   - the beat named is a real beat, within 70 ms, on 90 % of estimates;
 *   - the bar is the right length, three or four, on 95 % of them, and on
 *     METRE_PLACED of them with the one placed: a grid that knows nothing
 *     says four, so a song in four it has not counted would pass on the
 *     default;
 *   - the one is called on ONE_KNOWN of them and never wrongly on more than
 *     3 %. Half-time is asked neither: it is counted at half its written
 *     tempo, which is what the name means, so its ones are every other of the
 *     truth's and the presses are what is asked;
 *   - of the kicks pressed full (over 1.2), 95 % are on the style's heavy
 *     place, and PRESSED of the kicks that are on it are pressed full;
 *   - asked of every half beat of the song, kick or no kick, only the heavy
 *     place answers a full press (95 %). A one-drop's kicks are all on three,
 *     so a grid that pressed every kick would pass the line above;
 *   - no kick is pressed as the one after a fill (over 1.25): these songs have
 *     no fill. A one-drop's or a waltz's single kick comes back after a gap in
 *     every bar, and by the gap alone every one of them was. Asked only of an
 *     ear that pressed something: one that presses nothing takes no kick for
 *     anything;
 *   - the phone's line says the count and where the weight is.
 *
 * And of the off-beat (PLAN 57-34, `src/lib/offbeat.ts`), the hand that answers
 * the weight, heard as the plate hears it (`HitSource`, Off-beat hit):
 *
 *   - 95 % of its hits are on the style's `answers`, begun within 120 ms of
 *     them, and none is on the weight;
 *   - ANSWERED of the bars have one on the place the style is known by. Tumbao
 *     is asked for less, its slap being the softest thing in the song, and
 *     steppers for nothing: its one is not known for much of the song;
 *   - the control is the hand that was there before, a cord on the snare. A
 *     one-drop's cross-stick comes down with its kick, so that hand is on the
 *     weight in every bar. If that were not so the ear would not be needed;
 *   - and before the bar is known, no hit at all: a hand on the wrong beat is
 *     worse than one at rest.
 *
 * And with the bar told (`BarGrid.tell`): with Link's bar the one-drop is still
 * pressed on three and the line still says so; with Link at a tempo the ear
 * does not hear, the told ones are pressed and nothing of the ear's; and a
 * DAW's bar of three is a bar of three, its fourth beat the next one.
 *
 * And the control, which is the accent as it was: the same songs' kicks
 * weighed from the one (`placeAt`). On the two styles whose low end leaves the
 * one empty that presses nothing at all, on a grid that has a place for the
 * kicks, so the lines above are about the weight and would be red without it.
 *
 * Steppers is asked for less on purpose. Its kick is level on all four beats
 * and it has no snare, so only the chord says which is the one, and the
 * honest answer for much of the song is that it is not known. What is held is
 * that nothing is pressed in the wrong place meanwhile.
 *
 * How the ear does on recordings is not here: the recordings are other
 * people's and are not in this repository. Those numbers are in
 * `src/lib/barEvidence.ts`.
 */
import { analysePcm } from '../src/lib/audioFeatures.ts';
import { Accent, accentGain, BarGrid, barLine, tellBar } from '../src/lib/barGrid.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { SR } from './arrangement.mjs';
import OWED_LINES from './barweight.owed.json';
import { BAR_LINE, playStyle, STYLES } from './rhythmstyles.mjs';

const FROM = 20, NEAR = 0.07, FULL = 1.2, AFTER_FILL = 1.26;
/** Least share of estimates the one is known on, and of the heavy place's kicks pressed full. */
const ONE_KNOWN = { default: 0.9, steppers: 0 };
const PRESSED = { default: 0.95, 'half-time': 0.45, steppers: 0 };
/** Least share of estimates that say the bar's length with the one placed. The nine first styles read 0.92 to 1; steppers, whose one is seldom known, 0.13 and 0.45. */
const METRE_PLACED = { default: 0.9, steppers: 0.1 };
/** Least share of the song's bars whose best answered place has a hit, and how late one may begin. */
const ANSWERED = { default: 0.9, tumbao: 0.7, steppers: 0 };
const LATE = 0.12, SOON = 0.03;
const COUNTED_AT_HALF = new Set(['half-time']);
/** The styles whose one is left empty: weighed from the one, nothing is pressed. */
const ONE_EMPTY = new Set(['one-drop', 'tumbao']);
const SAYS = {
  'one-drop': 'Counting the one, the weight on three',
  tumbao: 'Counting the one, the weight on the "and" of two',
  waltz: 'Counting the one, in three',
  'five-four': 'Counting the one, in five',
  'seven-eight': 'Counting the one, in seven',
  samba: 'Counting the one, in two, the weight on two',
  'slow-six-eight': 'Counting the one, in two',
  default: 'Counting the one',
};

/**
 * What the six styles of 57-36 are owed until the ear learns them is in
 * `scripts/barweight.owed.json`: the lines that are red, by style, by tempo
 * (`steady` on a click, `drift` with it wandering) and by the line's short
 * name, which is `check`'s last argument, each with what it printed. Read on
 * 2027-01-02: five-four, seven-eight and drum-and-bass are not counted at all,
 * so every line but the beat is red; samba is counted in four on a click and
 * not at all with the tempo wandering; dembow is counted, and on a click two
 * presses in thirty-four land on four; the slow six-eight is counted in three.
 * A line that turns green comes off there in the pull request that turned it,
 * one that reads differently is looked at and written down again, and a style
 * with nothing left comes out of `--owed=` in `scripts/checks.json`.
 */
const LINES = ['beat', 'metre', 'one', 'lands', 'halves', 'fill', 'says', 'hand', 'bars'];
const owedLines = (name, tempo) => (Object.hasOwn(OWED_LINES, name) ? OWED_LINES[name][tempo] ?? {} : {});
for (const [name, tempos] of Object.entries(OWED_LINES)) for (const [tempo, lines] of Object.entries(tempos)) {
  const unknown = Object.keys(lines).filter((id) => !LINES.includes(id));
  if ((tempo !== 'steady' && tempo !== 'drift') || unknown.length) { console.error(`barweight.owed.json: ${name}, ${tempo}${unknown.length ? `: no line "${unknown.join('", "')}"` : ' is not a tempo'}`); process.exit(2); }
}

/** The lines still owed for the style and tempo being asked, each taken out as it is asked; null for a style that is not owed. */
let passed = 0, failed = 0, waiting = 0, owedNow = null, owedAs = '';
const check = (name, ok, detail, id) => {
  const due = owedNow?.has(id) ?? false, was = due ? owedNow.get(id) : '';
  owedNow?.delete(id);
  if (due && !ok && detail === was) { waiting++; console.log(` owed ${name} — ${detail}`); return; }
  if (due && !ok) { failed++; console.log(` FAIL ${name} — ${detail}; owed, but it read "${was}" when it was: see why, then write it in scripts/barweight.owed.json for ${owedAs}`); return; }
  if (due) { failed++; console.log(` FAIL ${name} — ${detail}; it passes, so it is no longer owed: take "${id}" out of scripts/barweight.owed.json for ${owedAs}`); return; }
  if (ok) { passed++; console.log(` ok   ${name} — ${detail}`); return; }
  failed++; console.log(` FAIL ${name} — ${detail}${owedNow ? `; ${owedAs} is not owed this line` : ''}`);
};
const of = (table, name) => table[name] ?? table.default;
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)} %` : 'none');

/** One song through the ear: what it said at each estimate, and each kick's two weights. */
function listen(name, drift) {
  const { pcm, truth } = playStyle(name, { drift, seed: drift ? 2 : 1 });
  const grid = new BarGrid(), accent = new Accent();
  const heard = { estimates: 0, beat: 0, metre: 0, metrePlaced: 0, right: 0, wrong: 0, says: new Map() };
  const kicks = [], halves = { full: 0, onHeavy: 0 };
  // Every half beat of the song, in order: a beat, then its "and" where the style puts it.
  const slots = truth.beats.slice(0, -1).flatMap((t, i) => [
    { t, slot: 2 * truth.beatInBar[i] },
    { t: t + truth.style.swing * (truth.beats[i + 1] - t), slot: 2 * truth.beatInBar[i] + 1 },
  ]);
  let next = 0, half = 0, estimated = -1, b = 0;
  // Every answer and every snare the plate is told of, by the half beat it falls on; -1 is none of them.
  const ear = new HitSource(), last = { offbeat: null, snare: null };
  const answers = { at: new Map(), n: 0, late: 0, early: 0, snare: new Map(), snares: 0 };
  const slotAt = (t) => slots.find((s) => t >= s.t - SOON && t <= s.t + LATE) ?? { slot: -1, t };
  const hear = (what, t) => {
    if (t === null || t === last[what]) return;
    last[what] = t;
    if (what === 'offbeat' && grid.now.place === null && grid.now.half === null) answers.early++;
    if (t < FROM || t > slots[slots.length - 1].t) return;
    const s = slotAt(t), into = what === 'snare' ? answers.snare : answers.at;
    into.set(s.slot, (into.get(s.slot) ?? 0) + 1);
    if (what === 'snare') answers.snares++;
    else { answers.n++; answers.late = Math.max(answers.late, t - s.t); }
  };
  for (const reading of analysePcm(pcm, SR, 60)) {
    grid.update(reading, reading.time);
    ear.update(reading, reading.time, grid);
    const up = ear.value('offbeatHit');
    if (up > (last.up ?? 0)) hear('offbeat', grid.offbeat.at);
    last.up = up;
    hear('snare', reading.onsets?.snare?.at ?? null);
    while (next < truth.kicks.length && truth.kicks[next].t <= reading.time) {
      const { t, slot } = truth.kicks[next++], gain = accent.kick(grid, t, 1);
      if (t >= FROM) kicks.push({ onHeavy: slot === truth.style.heavy, gain, placed: grid.placeAt(t) !== null, fromTheOne: accentGain(grid.placeAt(t), 1) });
    }
    while (half < slots.length && slots[half].t <= reading.time) {
      const { t, slot } = slots[half++];
      // An ear that counts half-time's 140 as 70, as players do, has half beats
      // twice as wide: the song's own "and"s fall between two of them, so only
      // its beats are asked.
      const counted = Math.max(1, Math.round((grid.now.period * truth.style.bpm) / 60));
      if (t < FROM || slot % counted || !(accentGain(grid.weighAt(t), 1) > FULL)) continue;
      halves.full++;
      if (slot === truth.style.heavy) halves.onHeavy++;
    }
    if (reading.time < FROM || grid.estimates === estimated) continue;
    estimated = grid.estimates;
    heard.estimates++;
    const now = grid.now, line = barLine(now);
    heard.says.set(line, (heard.says.get(line) ?? 0) + 1);
    if (now.beatAt === null) continue;
    if (now.beats === truth.style.beats) { heard.metre++; if (now.place !== null) heard.metrePlaced++; }
    while (b + 1 < truth.beats.length && Math.abs(truth.beats[b + 1] - now.beatAt) <= Math.abs(truth.beats[b] - now.beatAt)) b++;
    if (Math.abs(truth.beats[b] - now.beatAt) > NEAR) continue;
    heard.beat++;
    if (now.place !== null) heard[now.place === truth.beatInBar[b] ? 'right' : 'wrong']++;
  }
  const bars = truth.beats.filter((t, i) => t >= FROM && truth.beatInBar[i] === 0).length;
  return { heard, kicks, halves, answers, bars };
}

const args = process.argv.slice(2), stop = (why) => { console.error(why); process.exit(2); };
const isStyle = (name) => Object.hasOwn(STYLES, name), styles = Object.keys(STYLES).join(', ');
const owed = new Set();
for (const arg of args.filter((a) => a.startsWith('-'))) {
  if (!arg.startsWith('--owed=')) stop(`no flag "${arg}": only --owed=style,style`);
  for (const name of arg.slice(7).split(',')) {
    if (!name || name !== name.trim()) stop(`"${arg}" has an empty name: write the styles with commas and no spaces, or the next word is read as a style to run alone`);
    if (!isStyle(name)) stop(`no style "${name}": ${styles}`);
    if (!Object.keys(owedLines(name, 'steady')).length && !Object.keys(owedLines(name, 'drift')).length) stop(`"${name}" is owed no line in scripts/barweight.owed.json: take it out of --owed`);
    owed.add(name);
  }
}
const asked = args.filter((a) => !a.startsWith('-'));
for (const name of asked) if (!isStyle(name)) stop(`no style "${name}": ${styles}`);
for (const name of owed) if (asked.length && !asked.includes(name)) stop(`"${name}" is owed but is not one of the styles this run plays: ${asked.join(', ')}`);
for (const name of asked.length ? asked : Object.keys(STYLES)) {
  for (const drift of [0, 0.03]) {
    const tempo = drift ? 'drift' : 'steady';
    owedNow = owed.has(name) ? new Map(Object.entries(owedLines(name, tempo))) : null;
    owedAs = `${name}, ${tempo}`;
    const { heard: h, kicks, halves, answers: a, bars } = listen(name, drift);
    console.log(`\n${name}, ${STYLES[name].beats} beats at ${STYLES[name].bpm}${drift ? ', the tempo wandering 3 %' : ''}`);
    check('the beat it names is a beat', h.estimates > 100 && h.beat >= 0.9 * h.estimates, `${pct(h.beat, h.estimates)} of ${h.estimates} estimates`, 'beat');
    check(`the bar is of ${STYLES[name].beats}`, h.metre >= 0.95 * h.estimates && h.metrePlaced >= of(METRE_PLACED, name) * h.estimates, `${pct(h.metre, h.estimates)}, ${pct(h.metrePlaced, h.estimates)} with the one placed`, 'metre');
    if (!COUNTED_AT_HALF.has(name)) {
      check(of(ONE_KNOWN, name) ? 'the one is known, and never on another beat' : 'the one is never called on another beat', h.right >= of(ONE_KNOWN, name) * h.estimates && h.wrong <= 0.03 * h.estimates,
        `right ${pct(h.right, h.estimates)}, wrong ${pct(h.wrong, h.estimates)}`, 'one');
    }
    const heavy = kicks.filter((k) => k.onHeavy), full = kicks.filter((k) => k.gain > FULL), landed = full.filter((k) => k.onHeavy);
    check('the full presses land on the weight', heavy.length >= 15 && full.length > 0 && landed.length >= 0.95 * full.length && landed.length >= of(PRESSED, name) * heavy.length,
      `${landed.length} of ${full.length} on it, ${landed.length} of its ${heavy.length} kicks pressed full (${kicks.length} kicks)`, 'lands');
    check('and no other half beat of the song asks for one', halves.full > 0 && halves.onHeavy >= 0.95 * halves.full, `${halves.onHeavy} of ${halves.full}`, 'halves');
    const fills = kicks.filter((k) => k.gain > AFTER_FILL).length;
    check('no kick is taken for the end of a fill', fills === 0 && full.length > 0, `${fills} of ${kicks.length}, ${full.length} pressed full`, 'fill');
    const says = of(SAYS, name), said = h.says.get(says) ?? 0;
    const others = [...h.says.keys()].filter((l) => l && l !== says && (l.startsWith('Counting') || !BAR_LINE.test(`${l}.`)));
    check(`it says "${says}"`, said > 0 && said >= of(ONE_KNOWN, name) * h.estimates && others.length === 0, `${pct(said, h.estimates)}${others.length ? `, and also "${others.join('", "')}"` : ''}`, 'says');
    const { answers, heavy: weight } = STYLES[name], hits = (slots, from = a.at) => slots.reduce((n, s) => n + (from.get(s) ?? 0), 0);
    // The least of them, so an ear that heard only the first of two answers is caught.
    const least = Math.min(...answers.map((s) => hits([s])));
    check('the off-beat hand comes down on the answer, never on the weight', hits(answers) >= 0.95 * a.n && (a.n > 0 || of(ANSWERED, name) === 0) && hits([weight]) === 0,
      `${hits(answers)} of ${a.n} hits on it${a.n ? `, the latest ${(1000 * a.late).toFixed(0)} ms behind` : ''}${a.n > hits(answers) ? `, the rest ${[...a.at].filter(([s]) => !answers.includes(s)).map(([s, n]) => `${n} at half beat ${s}`).join(', ')}` : ''}`, 'hand');
    check('  in the bars that have one, and only once the bar is known', least >= of(ANSWERED, name) * bars && a.early === 0, `${answers.map((s) => `${hits([s])} at half beat ${s}`).join(', ')}, in ${bars} bars; ${a.early} before`, 'bars');
    if (name === 'one-drop') check('a hand on the snare, as it was, comes down on the weight in every bar (the control)', hits([weight], a.snare) >= 0.9 * bars, `${hits([weight], a.snare)} times in ${bars} bars, ${a.snares - hits([weight], a.snare)} elsewhere`);
    if (ONE_EMPTY.has(name)) {
      const was = kicks.filter((k) => k.fromTheOne > FULL).length, placed = kicks.filter((k) => k.placed).length;
      check('weighed from the one, as it was, nothing is pressed (the control)', was === 0 && placed >= 0.9 * kicks.length, `${was} of ${kicks.length} kicks, ${placed} of them placed`);
    }
    // A line on the list that this style is never asked would be owed for ever.
    for (const id of owedNow?.keys() ?? []) check(`${owedAs} is owed "${id}"`, false, 'that line is not asked of it: take it out of scripts/barweight.owed.json');
    owedNow = null;
  }
}

/** The one-drop with its bar told by a source whose tempo is `times` the song's. */
function told(times) {
  const { pcm, truth } = playStyle('one-drop', { bars: 24 });
  const grid = new BarGrid(), period = 60 / truth.style.bpm / times, first = truth.beats[0];
  const got = { onThree: 0, threes: 0, ones: 0, onesFull: 0, says: new Map() };
  let whole = -1;
  for (const reading of analysePcm(pcm, SR, 60)) {
    grid.update(reading, reading.time);
    const beat = Math.floor((reading.time - first) / period);
    if (beat < 0) continue;
    grid.tell(first + beat * period, period, beat % 4, reading.time);
    if (beat === whole || reading.time < FROM) continue;
    whole = beat;
    const full = accentGain(grid.weighAt(first + beat * period), 1) > FULL, line = barLine(grid.now);
    got.says.set(line, (got.says.get(line) ?? 0) + 1);
    if (beat % 4 === 2) { got.threes++; if (full) got.onThree++; }
    if (beat % 4 === 0) { got.ones++; if (full) got.onesFull++; }
  }
  return got;
}
if (!asked.length) {
  console.log('\nWith the bar told');
  const says = (g) => [...g.says.keys()].join('", "');
  const link = told(1), other = told(1.5);
  check('Link\'s bar at the song\'s tempo: the one-drop is still pressed on three, not on the one', link.threes > 10 && link.onThree === link.threes && link.onesFull === 0 && says(link) === SAYS['one-drop'],
    `${link.onThree} of ${link.threes} threes, ${link.onesFull} of ${link.ones} ones, saying "${says(link)}"`);
  check('Link at half as fast again: its own ones are pressed', other.ones > 10 && other.onesFull === other.ones && other.onThree === 0 && says(other) === SAYS.default,
    `${other.onesFull} of ${other.ones} ones, ${other.onThree} of ${other.threes} threes, saying "${says(other)}"`);
  const grid = new BarGrid();
  tellBar(grid, { period: 500, beatAt: 5000, source: 'daw', seq: 1, bar: 2, barLen: 3 }, 5100, 5.1);
  const next = [5, 5.5, 6, 6.5].map((t) => grid.weighAt(t)), line = barLine(grid.now);
  check('a DAW\'s bar of three: after its third beat comes the one', next.join() === '1,0,1,1' && line === SAYS.waltz, `places ${next.join(', ')} from its third beat on, saying "${line}"`);
}
console.log(`\n${passed}/${passed + failed} checks passed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed === 0 ? 0 : 1);
