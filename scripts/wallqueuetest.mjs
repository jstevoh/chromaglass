#!/usr/bin/env node
/**
 * The Metal wall's waiting frames (`native/metal/CGWallQueue.h`, PLAN
 * 13-native-1h-2n), against answers worked by hand, in node:
 *
 *   npm run wallqueue
 *
 * What was read. On the owner's MacBook Pro with the 4K projector, the wall
 * held 3840x2160 at 57.9 presented frames a second of 60 for 90 seconds, with
 * 93 refreshes that showed the last frame again and 93 frames thrown away
 * unseen: the same number, to the frame. A frame that lands a hair after its
 * refresh costs the wall twice. That refresh finds nothing and repeats, and
 * then that frame and the next one both arrive before the following refresh,
 * where the wall's one waiting slot keeps the newer and throws the older
 * away. One late frame, two faults a viewer can see: a held picture, then a
 * jump.
 *
 * What changed. The waiting slot is a queue, first in, first out, two deep
 * for a wall whose own refresh asks its producer for frames (`onRefresh` is
 * set) and one deep, newest wins, as before, for a producer that runs free.
 * The rule is plain C++ in its own header so the wall and this check run the
 * same lines: this script compiles `scripts/wallqueuetest.cc` against the
 * header, runs it, and holds every line it prints to the answer worked out
 * below. The wall itself is Objective-C++ and compiles only on a Mac, so the
 * last part here reads its source for the calls that put the rule to use,
 * and `npm run macshell` builds it. Whether the projector then shows every
 * refresh is a reading on the real wall (`docs/plan/needs/13-native-1h-2n-mbp.md`):
 * nothing here claims it.
 *
 * The made-up producer in the driver. Time is counted in thousandths of a
 * refresh. A frame costs 720 (the reading's 9 ms of GPU and 3 of engine in a
 * 16.7 ms refresh) unless a case names another cost. Each refresh, in the
 * wall's order: the frames that finished since the last refresh are pushed,
 * the refresh asks for one more unless two are still out (the app's own
 * limit), and the oldest waiting frame is taken, or the refresh is a repeat.
 *
 *   steady    No late frame, 60 refreshes. The first refresh has nothing to
 *             show and the frame asked at the last is not back in time, so
 *             59 are presented, with no repeat and no drop, at either depth:
 *             the queue costs nothing when nothing is late.
 *   late      Frame 30 costs 1080, so it lands after refresh 31 began.
 *             One deep (the control, the wall before this change): refresh
 *             31 repeats, frames 30 and 31 both land before refresh 32, and
 *             the slot throws 30 away. One repeat and one drop: the reading's
 *             pair. Two deep: refresh 31 still repeats (nothing can show a
 *             frame that does not exist yet), but 30 and 31 both wait, 30 is
 *             shown at 32 and from then on one frame stays in hand. One
 *             repeat, no drop.
 *   twice     A second late frame at 45. One deep pays again: two repeats,
 *             two drops. Two deep pays nothing: the frame in hand is shown
 *             while the late one arrives.
 *   reading   One late frame a second for 90 seconds at 60 Hz, 5,400
 *             refreshes. One deep gives 90 repeats and 90 drops, which is
 *             the shape of the 93 and 93 that were read. Two deep gives one
 *             repeat and no drop in the whole run.
 *   long      Frame 45 takes 2.3 refreshes. No queue hides a frame that
 *             long: refresh 47 cannot even ask, because two are out. Two
 *             deep still loses no frame; it repeats twice instead of three
 *             times.
 *
 * In every run three things must hold: frames are shown in the order they
 * were made (`ordered`), every frame made was shown, thrown away or is still
 * waiting (`conserved`), and the queue never held more than its depth
 * (`bounded`).
 *
 * The cost, said plainly, because the queue is not free: from the first late
 * frame on, a clocked wall shows each frame one refresh later than before
 * (16.7 ms at 60 Hz), and stays there. `held=1` in the two-deep lines is that
 * frame in hand, and the wall's `latencyMsMean` shows it on the real thing.
 */
import { spawnSync } from 'node:child_process';
import { lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

let failed = 0;
const line = (ok, what, got) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`);
};

/* A compiler. CI's Linux and both Macs carry one; a machine without one is
 * a red line, never a skipped check, because a check that skips is green on
 * the day the rule breaks. */
const compilers = [process.env.CXX, 'c++', 'clang++', 'g++'].filter(Boolean);
const compiler = compilers.find(c => spawnSync(c, ['--version'], { encoding: 'utf8' }).status === 0);
line(!!compiler, 'a C++ compiler is here to build the rule', compiler || `tried ${compilers.join(', ')}`);
if (!compiler) process.exit(1);

/* Built twice. Once as C++17 with every warning an error, which is how the
 * Electron wall is built (`desktop/native/metal/build.mjs`). Once as C++11,
 * syntax only: the Mac app's SwiftPM target names no standard, the wall
 * already needs C++11 and nothing newer, and the rule must not be the file
 * that raises that. */
const folder = mkdtempSync(join(tmpdir(), 'wallqueue-'));
const binary = join(folder, process.platform === 'win32' ? 'wallqueue.exe' : 'wallqueue');
const source = join(root, 'scripts/wallqueuetest.cc');
const include = `-I${join(root, 'native/metal')}`;
let printed = '';
try {
  const build = spawnSync(compiler, ['-std=c++17', '-O1', '-Wall', '-Wextra', '-Werror', include, source, '-o', binary], { encoding: 'utf8' });
  line(build.status === 0, 'the rule and its driver compile as C++17 with no warning', build.status === 0 ? undefined : (build.stderr || '').trim().split('\n').slice(0, 6).join(' | '));
  const old = spawnSync(compiler, ['-std=c++11', '-Wall', '-Wextra', '-Werror', '-fsyntax-only', include, source], { encoding: 'utf8' });
  line(old.status === 0, 'and as C++11, the oldest standard the wall itself already needs', old.status === 0 ? undefined : (old.stderr || '').trim().split('\n').slice(0, 6).join(' | '));
  if (build.status === 0) {
    const ran = spawnSync(binary, [], { encoding: 'utf8' });
    line(ran.status === 0, 'the driver runs to its end', ran.status === 0 ? undefined : `status ${ran.status} ${ran.signal || ''} ${(ran.stderr || '').trim()}`);
    printed = ran.stdout || '';
  }
} finally {
  rmSync(folder, { recursive: true, force: true });
}

/* The driver's lines by their first two words ("run late-2") or their first
 * word ("burst"). A line that is missing reads as `undefined` and fails its
 * comparison, so a driver that printed nothing cannot pass. */
const got = new Map();
for (const text of printed.split('\n')) {
  const words = text.trim().split(' ');
  if (!words[0]) continue;
  const key = words[0] === 'run' ? `run ${words[1]}` : words[0];
  got.set(key, words.slice(words[0] === 'run' ? 2 : 1).join(' '));
}
const holds = (key, want, what) => line(got.get(key) === want, what, got.get(key) === want ? want : `got "${got.get(key)}", want "${want}"`);
const sound = 'ordered=1 conserved=1 bounded=1';

// Nothing late: the queue is free.
holds('run steady-1', `presented=59 repeats=0 drops=0 held=0 high=1 unasked=0 ${sound}`,
  'steady, one deep: 59 of 60 shown (the first refresh has nothing yet), no repeat, no drop');
holds('run steady-2', `presented=59 repeats=0 drops=0 held=0 high=1 unasked=0 ${sound}`,
  'steady, two deep: the same, and the queue never holds a second frame');

// One late frame: the fault that was read, and what two slots make of it.
holds('run late-1', `presented=58 repeats=1 drops=1 held=0 high=1 unasked=0 ${sound}`,
  'late, one deep (the wall before): one late frame costs a repeat and a thrown frame, the pair that was read');
holds('run late-2', `presented=58 repeats=1 drops=0 held=1 high=2 unasked=0 ${sound}`,
  'late, two deep: the same frame costs one repeat and nothing is thrown away; one frame stays in hand');

// A second late frame: paid again by one slot, absorbed by two.
holds('run twice-1', `presented=57 repeats=2 drops=2 held=0 high=1 unasked=0 ${sound}`,
  'twice, one deep: every late frame is paid for again');
holds('run twice-2', `presented=58 repeats=1 drops=0 held=1 high=2 unasked=0 ${sound}`,
  'twice, two deep: the second late frame costs nothing');

// The reading's shape: one late frame a second for ninety seconds.
holds('run reading-1', `presented=5309 repeats=90 drops=90 held=0 high=1 unasked=0 ${sound}`,
  'ninety seconds with a late frame each second, one deep: 90 repeats and 90 drops (read on the wall: 93 and 93)');
holds('run reading-2', `presented=5398 repeats=1 drops=0 held=1 high=2 unasked=0 ${sound}`,
  'the same ninety seconds, two deep: one repeat and no drop in 5,400 refreshes');

// A frame longer than two refreshes: what the queue does not claim.
holds('run long-1', `presented=56 repeats=3 drops=2 held=0 high=1 unasked=1 ${sound}`,
  'a frame 2.3 refreshes long, one deep: three repeats, two drops, one refresh that could not ask');
holds('run long-2', `presented=57 repeats=2 drops=0 held=1 high=2 unasked=1 ${sound}`,
  'the same, two deep: still two repeats (no queue hides a frame that long), but no frame is lost');

/* Two deep must be better than one deep by the measure the owner sees, and
 * the comparison is made from the numbers, so a driver whose two depths ran
 * the same code would fail here even if both lines matched by accident. */
const count = (key, name) => Number((got.get(key) || '').match(new RegExp(`${name}=(\\d+)`))?.[1] ?? NaN);
line(count('run reading-1', 'repeats') + count('run reading-1', 'drops') === 180 && count('run reading-2', 'repeats') + count('run reading-2', 'drops') === 1,
  'faults a viewer can see in the ninety seconds fall from 180 to 1',
  `${count('run reading-1', 'repeats') + count('run reading-1', 'drops')} to ${count('run reading-2', 'repeats') + count('run reading-2', 'drops')}`);

// The queue by itself.
holds('burst', 'thrown=0,0,1 first=11 size=2 holds=011 at=12,13 high=2',
  'a third frame onto a full queue throws the oldest (11) and keeps 12 then 13, in order');
holds('narrow', 'thrown=2 order=12,13 size=1 at=14',
  'a wall whose producer stops being clocked keeps one: both waiting frames go, oldest first, and the new one stays');
holds('take', 'took=1 seq=14 again=0 size=0',
  'a take hands over the oldest frame, and an empty queue says so');
holds('edges', 'zero=1,1 nine=1,2 first=12 at=13,14',
  'a depth of 0 is held to one and a depth of 9 to two, so a slip cannot write past the slots');
holds('drain', 'left=2 order=13,14 size=0 holds=0',
  'closing drains what is left, oldest first, for the wall to release');
holds('high', 'reset=0 before=2 held=1', 'the high-water mark starts again from what is waiting: nothing on an empty queue, one with a frame still in it');
holds('keeps', 'clocked=2 free=1',
  'a wall that asks its producer keeps two; a free-running producer keeps one, newest wins, as before');

/* The counts the reading needs. `skipped` is refreshes the display link did
 * not call for, from the gap between two target times: none for the first
 * refresh or a gap of one, one for a gap of two, two for three; a gap of 1.4
 * rounds to one refresh (none skipped) and 1.6 to two (one skipped); half a
 * refresh, a target that runs backwards and a rate of zero count nothing; a
 * 60 Hz gap on a wall that believes it is at 120 counts one (which is why the
 * wall has to be told when its screen's rate changes, 13-native-1h-9: the pins
 * on `refreshRate` below, and the app's side in `npm run macshell`); and a gap over a quarter
 * second is a pause (the display slept), counted as one pause, not thousands
 * of skips. */
holds('skipped', 'first=0 one=0 two=1 three=2 early=0 late=1 half=0 back=0 fast=1 pause=0 nohz=0',
  'refreshes the link never called are counted from the gap between targets');
holds('paused', 'short=0 edge=0 under=0 over=1 long=1 first=0',
  'a gap over a quarter second is a pause, counted apart from skips: 0.24 s is not one, 0.26 s is');

/* The wall's source. It compiles only on a Mac, so here its text is held to
 * the calls that put the rule to use: a wall that kept its own one slot
 * beside an unused header would pass everything above.
 *
 * The text is read without its comments and without its white space, and
 * each pin is a whole run of statements, not one call. The first pins here
 * were single calls looked for anywhere in the file, and a review found what
 * that lets through: the call left in a comment with `const int keeps = 1;`
 * under it; the queue emptied the line before the push; a loop after the
 * take that drains what is left; any one of the counters deleted, so the
 * Mac reading prints a zero that means nothing. A run of statements cannot
 * have a line slipped into or out of it and still match, and the counts
 * below say the queue is touched in the eight places pinned and nowhere
 * else. No string in the file holds a comment mark (the last line of this
 * block fails if one ever does), so taking comments out by pattern is safe. */
const squeeze = text => text.replace(/\s+/g, '');
const wallText = readFileSync(join(root, 'native/metal/CGMetalWall.mm'), 'utf8');
const wall = squeeze(wallText.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''));
const places = text => wall.split(text).length - 1;
const pins = [
  ['#include"CGWallQueue.h"', 'the wall includes the rule'],
  ['CGWallQueue<WallFrame>_waiting;', 'its waiting frames are the queue'],
  ['constintkeeps=cgWallKeeps(self.onRefresh!=nil);WallFramethrown[CG_WALL_QUEUE_SLOTS];intout=0;{std::lock_guard<std::mutex>hold(_lock);next.seq=++_seq;out=_waiting.push(next,keeps,thrown);_dropped+=(uint64_t)out;_received++;}for(inti=0;i<out;i++)CFRelease(thrown[i].surface);returnnext.seq;',
    'a push asks the depth from whether its refresh clocks the producer, puts the surface at the back of the queue under the lock, counts every frame thrown away as dropped and releases its surface, with nothing between those steps'],
  ['constboolwaiting=_waiting.holds(p.seq);if(!waiting&&std::find(_inflight.begin(),_inflight.end(),p.seq)==_inflight.end()){slot=&p;break;}',
    'a pool surface is written again only when it is neither waiting nor being shown'],
  ['for(inti=0;i<_waiting.size();i++)[outaddObject:@(_waiting.at(i).seq)];', 'every waiting frame is reported busy, not only the oldest'],
  ['constintskipped=cgWallSkipped(_previousTarget,refreshAt,_hz);constboolpaused=cgWallPaused(_previousTarget,refreshAt);_previousTarget=refreshAt;',
    'each refresh counts skips and pauses with the rule, from the target before it, and then becomes that target'],
  ['{std::lock_guard<std::mutex>hold(_lock);_vsyncs++;_skipped+=(uint64_t)skipped;if(paused)_pauses++;if(_waiting.take(&frame)){_inflight.push_back(frame.seq);snap=_snapWanted;_snapWanted=NO;}elseif(_presented>0){_repeats++;}}',
    'a refresh adds its skips and its pause, takes the oldest waiting frame and nothing more, and counts a repeat when none waited'],
  ['std::atomic<double>_hz;', 'the rate the skips are read at can be changed while the link\'s thread reads it'],
  ['-(void)setRefreshRate:(double)hz{if(hz>0)_hz=hz;}', 'the host tells the wall its screen\'s rate, and a rate that is no rate is not taken'],
  ['-(double)refreshRate{return_hz.load();}', 'the wall says the rate it was last told'],
  ['_noDrawable++;CFRelease(frame.surface);return;', 'a refresh with no drawable is counted and its frame released'],
  ['@"skipped":@(_skipped)', 'the wall reports skipped'],
  ['@"pauses":@(_pauses)', 'the wall reports pauses'],
  ['@"noDrawable":@(_noDrawable)', 'the wall reports refreshes with no drawable'],
  ['@"queueHigh":@(_waiting.high())', 'the wall reports the most frames that waited'],
  ['@"queueKeeps":@(cgWallKeeps(self.onRefresh!=nil))', 'the wall reports the depth in force'],
  ['_skipped=_pauses=_noDrawable=0;_waiting.resetHigh();', 'a reset of the numbers starts the new counters and the high-water mark again'],
  ['WallFrameleft[CG_WALL_QUEUE_SLOTS];intwaiting=0;{std::lock_guard<std::mutex>hold(_lock);waiting=_waiting.drain(left);}for(inti=0;i<waiting;i++)CFRelease(left[i].surface);',
    'closing drains the queue and releases every surface left in it'],
];
for (const [text, what] of pins) line(wall.includes(text), `CGMetalWall.mm: ${what}`, wall.includes(text) ? undefined : `missing ${text}`);
/* Once each, and the queue named nowhere else: push, holds, size, at, take,
 * high, resetHigh, drain. A second push, a second take or a clear() added
 * anywhere in the file changes one of these counts. */
const uses = { '_waiting.': 8, '_waiting.push(': 1, '_waiting.take(': 1, '_waiting.drain(': 1, 'keeps=': 1, '_previousTarget=': 1, '_repeats++': 1, '_dropped+=': 1 };
for (const [text, want] of Object.entries(uses)) {
  const got = places(text);
  line(got === want, `CGMetalWall.mm: \`${text}\` stands in ${want} place${want === 1 ? '' : 's'} of the code`, got === want ? undefined : `found ${got}`);
}
{
  const marks = (wallText.match(/"(?:[^"\\\n]|\\.)*"/g) ?? []).filter(text => text.includes('//') || text.includes('/*'));
  line(marks.length === 0, 'CGMetalWall.mm: no string holds a comment mark, so the text above was read as the compiler reads it', marks.length ? marks.slice(0, 3).join(' ') : undefined);
}
line(!wall.includes('_pending'), 'CGMetalWall.mm: the one waiting slot is gone', wall.includes('_pending') ? 'still names _pending' : undefined);

/* The Mac app builds the wall through symbolic links (mac/Sources/CGMetalWall),
 * so the header has to be reachable beside the linked .mm or the app's build
 * fails on the include. */
{
  const link = join(root, 'mac/Sources/CGMetalWall/CGWallQueue.h');
  let lands = '';
  let isLink = false;
  try {
    isLink = lstatSync(link).isSymbolicLink();
    lands = realpathSync(link);
  } catch (error) {
    lands = String(error.code || error);
  }
  line(isLink && lands === realpathSync(join(root, 'native/metal/CGWallQueue.h')),
    'the Mac app reaches the rule by a symbolic link beside the wall', isLink ? lands.replace(root, '.') : `not a link: ${lands}`);
}

process.exit(failed ? 1 : 0);
