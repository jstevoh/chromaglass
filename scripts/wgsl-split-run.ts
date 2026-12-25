/*
  The run behind `npm run halves` (PLAN 50e-7): which displays are cut, which are drawn, how the work is shared, and the bars the
  run as a whole is held to. What is done to ONE display (its modules, its pictures, its echo) is wgsl-split.ts; the inputs it is
  drawn over are wgsl-split-inputs.ts. This was the end of wgsl-split.ts until PLAN 50e-7f, and moved out when it grew the three
  things below.

  Shared among several pages. Nearly all of the run is software WebGPU compiling a pipeline at its first draw, on one thread, and
  the regular run went through its pictures one after another on a machine with four. `scripts/wgsl.mjs` now opens a few browsers
  (browsers and not pages: the pages of one browser share its GPU process, and so its one compile at a time) and gives each a lane.
  Every lane cuts every display, since the choice of what to draw is made from all the cuts and takes seconds, does its own share
  of the drawing and building, and returns a tally (`HalvesPart`); `sumHalves` adds the tallies and says the check's lines. The
  bars are read off the sum only: a lane alone cannot know whether an output varied or a value was used somewhere else.

  And in two parts, each a check of its own on a runner of its own (`npm run halves -- --part 1/2`). Lanes were not enough: on
  main's first run of it a hosted runner with four of them was stopped at 20 minutes with nothing said, so the check had never once
  given its answer there. The displays are dealt out to the parts the way they are to the lanes, and each part is held to every
  bar by itself, so no part leans on what another one saw. The one bar that is about the run as a whole is the reach, and it is
  shared out by name (`OWED_BY_TWO`). Without `--part` one run does it all.

  Held to its reach. The echo proves each value the splitter chose to carry; it cannot see one the splitter wrongly left out, and
  nor can the picture on a path no picture takes. So the run asks of every carried value, by name, that at least one picture
  somewhere changes when it is turned (`REACH` below).
*/
import type { DisplaySplit } from '../src/gpu/displaySplit';
import { CARRY_PER_TARGET } from '../src/gpu/displaySplit';
import { Inputs, NOISE } from './wgsl-split-inputs';
import { BLANK_SHARE_MIN, FINALS, HANDS, OUTPUTS, OUTPUTS_VARY_MIN, cutFor, echoRandom, halvesModules, pictureSame, splitRig, stage, type SplitRig } from './wgsl-split';

/**
 * One display for the run: its label, its text, whether this rig can draw it in one pass (a lean display, yes; the whole one, no,
 * see `choose`), and whether it is drawn whatever the others hold (Classic, the look an install opens on).
 */
export interface Shown { label: string; code: string; draw: boolean; always?: boolean }

/** One lane's tally, plain data so it can leave the page it was made in. */
export interface HalvesPart {
  /** What the adapter grants, for the printed line. */
  limits: string;
  /** The most floats a cut may carry there. */
  budget: number;
  /** Displays dealt to this part of the run (all of them, in a run of one part), and pictures it set out to draw: the same in every lane, or the lanes were not one run. */
  displays: number;
  chosen: number;
  /** Displays this lane compiled and built in halves without a complaint. */
  built: number;
  /** Displays whose restores sent a random carry back as it was. */
  restored: number;
  pictures: number;
  values: number;
  /** The most distinct values each output took in one pass. */
  most: number[];
  /** The least the two red controls caught in any picture of this lane. */
  blankLeast: number;
  crossLeast: number;
  floats: number;
  echoed: number;
  /** Every carried scalar's name over all the displays, and those that changed a picture of this lane when turned. */
  carried: string[];
  open: string[];
  /** Floats and targets of each cut. */
  cuts: { floats: number; targets: number }[];
  said: string[];
  errors: string[];
}

/**
 * The carried names no picture can open, each with the reason. The bar (REACH) is that every other name a cut carries changes some
 * picture when it is turned, and that these do not: a name here that opens has lost its reason, and fails until it is taken off.
 */
const DYE_THROUGH = 'the light left after the dye is a module variable that every decode sets before it changes it, and the second half reads it only after a decode of its own, so what crosses is always written over; the splitter carries it because it does not follow the order inside a called function';
const GLOW_RED = 'the glow of the dye under a black lamp is blue, with no red in it (`GLOW_BLUE`, plateGlow.ts, whose first number is 0), so what the dye lets through of red is multiplied by nothing';
const SHUT: Record<string, string> = { 'dyeThrough.x': DYE_THROUGH, 'dyeThrough.y': DYE_THROUGH, 'dyeThrough.z': DYE_THROUGH, 'glowFilter.x': GLOW_RED };

/**
 * The display's text with one constant changed, for this run only, so that "the same picture" can go on meaning the same to the last
 * bit. The glasses' gap is read as `hi.z * 0.06` and used as `view.gap * 66.66667`. Inside one shader a compiler may fold the two
 * into `hi.z * 4.0`, one rounding where the text has two; with the cut between them it cannot, and each half is right on its own.
 * Measured on software WebGPU, on the camera's lean display (`U.cameraOn > 1`) once the view texture held real fractions: 437 of
 * 73,728 values differed, the worst by 1.2e-7, one step of a 32-bit float; with 0.0625, a power of two, whose product is exact
 * folded or not, 0 did. Neither a tolerance (which would forgive a wrong value as soon as a rounded one, on every display) nor a
 * gap of nothing (which leaves the paths behind it shut) was taken. The cut, the carry and every statement are the plate's own.
 */
const GAP_READ = 'hi.z * 0.06,';
export function exactGap(whole: string): string {
  if (whole.split(GAP_READ).length !== 2) throw new Error(`npm run halves: the display no longer reads the gap once as \`${GAP_READ}\` (view.ts)`);
  return whole.replace(GAP_READ, 'hi.z * 0.0625,');
}

interface Cut { shown: Shown; split: DisplaySplit }

/**
 * Which displays are drawn. A picture costs a display's two backend compiles over again (software WebGPU compiles a pipeline at its
 * first draw), 8 to 21 s a display where this was first measured and ten times that on a busy cloud machine, so the run does not
 * draw all of them (all 34 distinct looks' displays were drawn once, when the splitter was written: every one the same in two
 * passes as in one). It draws a display when that one holds something the splitter writes which no display before it has shown:
 *
 *   a value, by name and type, that crosses the cut (a pack line, a load and a restore of its own);
 *   a number of statements the second half replays, and a number of `let`s the first half takes early;
 *   a carry full to its last float (32 on eight targets), the packing's edge.
 *
 * Until PLAN 50e-7f it was one display for each distinct LIST of carried values, which held the count at 16 by an accident: once the
 * splitter stopped sending values nobody reads (50e-7g) the lists came apart, 27 of them, most differing from another by one absent
 * value. What a distinct list has that this cover has not is its own places for the same values, and those are now asked of every
 * display, drawn or not, by a random carry through its restores (`echoRandom`), which costs a pipeline of a few lines and no big
 * compile. What neither holds is where the cut falls in the statements that remain after a display's gates are stripped: a display
 * not drawn has its halves compiled and built, and its restores proved, but not its picture.
 *
 * The whole display (every gate in) is compiled and built in halves but not drawn: this rig's one-pass draw of it takes software
 * WebGPU's GPU process down some 13 s in (exit code 11, with all-zero inputs and with a 2 by 2 scissor too; no pixels drawn, it
 * survives), before any half is involved, and a comparison needs its one-pass side (PLAN 50e-7e).
 */
function choose(cuts: Cut[], budget: number): Set<Cut> {
  const seen = new Set<string>();
  const drawn = new Set<Cut>();
  // In the order the displays come, the ones always drawn in their own place and not ahead of the rest: ahead, Classic's values are
  // taken off everyone behind it and the cover shrinks from 16 displays to 14, which is two pictures fewer for nothing gained.
  for (const c of cuts) {
    if (!c.shown.draw) continue;
    const { split } = c;
    const holds = [...split.carried.map((v) => `${v.scalars.join(' ')}: ${v.type}`), `replays ${split.replayed}`, `early ${split.early}`];
    if (split.floats === budget * CARRY_PER_TARGET) holds.push('full');
    const fresh = holds.filter((h) => !seen.has(h));
    if (!fresh.length && !c.shown.always) continue;
    fresh.forEach((h) => seen.add(h));
    drawn.add(c);
  }
  return drawn;
}

/** Which share of the run this is: part `at` (from 0) of `of`. */
export interface Share { at: number; of: number }

/**
 * The carried names the second part of a run in two answers for; the first answers for every other one. A value opens only on some
 * displays (`dish1` on the one with two dishes spread), so the reach cannot be asked of each part whole, and a list per part would
 * let a name nobody listed go unasked. With one list, a name is owed by exactly one part whatever it is: a new one falls to the
 * first until it is put here. A name here that no cut carries any more fails the run, and a change in the cuts that moves a name's
 * only opening to the other part's displays fails the part that owes it, by name.
 */
const OWED_BY_TWO: string[] = [];

/** A display that is not drawn: both halves as pipelines, on the layouts `pictureSame` draws with. Returns the refusals as lines. */
async function halvesBuild(rig: SplitRig, label: string, split: DisplaySplit): Promise<string[]> {
  const errors: string[] = [];
  rig.device.pushErrorScope('validation');
  try {
    await stage(rig, split.first, split.targets, false);
    await stage(rig, split.second, FINALS, true);
  } catch (e) {
    errors.push(`${label} halves as pipelines: ${(e as Error).message}`);
  }
  const refused = await rig.device.popErrorScope();
  if (refused) errors.push(`${label} halves as pipelines: ${refused.message.split('\n')[0]}`);
  return errors;
}

/**
 * One lane of the run. Every display is cut, both halves compiled as modules and both built as pipelines on the layout a draw would
 * use (the second half's with the carry's group beside the display's own, so a half that needed a seventeenth sampled texture, or a
 * target this adapter does not grant, is refused here and not on a show machine). The first version of this check compiled the
 * modules only for the displays it did not draw, 63 of 74, and said "compile and build" of all of them; the review caught it.
 * The drawn displays are dealt one at a time to the parts, and each part's to its lanes, and then the others, so none gets all the
 * slow ones. The parts are dealt first, so that which display a part draws does not hang on how many processors its machine has.
 */
export async function halvesLane(shown: Shown[], lane: number, lanes: number, share: Share): Promise<HalvesPart | string> {
  const rig = await splitRig();
  if (typeof rig === 'string') return rig;
  const part: HalvesPart = {
    limits: rig.limits, budget: rig.budget, displays: 0, chosen: 0, built: 0, restored: 0, pictures: 0, values: 0, most: new Array<number>(FINALS).fill(0),
    blankLeast: 1, crossLeast: 1e9, floats: 0, echoed: 0, carried: [], open: [], cuts: [], said: [], errors: [],
  };
  const cuts: Cut[] = [];
  for (const d of shown) {
    try {
      cuts.push({ shown: d, split: cutFor(d.code, rig.budget) });
    } catch (e) {
      // Every lane meets it; one of each part says it.
      if (lane === 0) part.errors.push(`${d.label} split: ${(e as Error).message}`);
    }
  }
  const drawn = choose(cuts, rig.budget);
  const mine = [...drawn, ...cuts.filter((c) => !drawn.has(c))].filter((_, i) => i % share.of === share.at);
  // A display the splitter threw on is an error above, and still one this run owed: counted, so that "n of n" cannot come true without it.
  part.displays = mine.length + (shown.length - cuts.length);
  part.chosen = mine.filter((c) => drawn.has(c)).length;
  part.carried = [...new Set(cuts.flatMap((c) => c.split.carried.flatMap((v) => v.scalars)))];
  part.cuts = cuts.map((c) => ({ floats: c.split.floats, targets: c.split.targets }));
  const inputs = new Inputs(rig.device, NOISE[0]);
  const open = new Set<string>();
  const dealt = mine.filter((_, i) => i % lanes === lane);
  for (const c of dealt) {
    const { label, code } = c.shown;
    const refused = await halvesModules(rig, label, c.split);
    if (refused.length) { part.errors.push(...refused); continue; }
    const back = await echoRandom(rig, label, c.split, inputs);
    if (back.length) part.errors.push(...back);
    else part.restored++;
    if (!drawn.has(c)) {
      const failed = await halvesBuild(rig, label, c.split);
      if (failed.length) part.errors.push(...failed);
      else part.built++;
      continue;
    }
    // A display that is drawn builds its pipelines there, inside the picture's own error scope; building them here too would
    // only pay its two backend compiles twice.
    const asked = performance.now();
    const picture = await pictureSame(rig, label, code, c.split);
    part.floats += picture.floats;
    if (picture.errors.length) { part.errors.push(...picture.errors); continue; }
    part.built++;
    part.pictures++;
    // The time is printed and judged by nobody: it is what the check's `minutes` are read from, display by display. The names are what `OWED_BY_TWO` is written from.
    part.said.push(`${picture.said}; ${((performance.now() - asked) / 1000).toFixed(0)} s; open: ${picture.open.join(' ')}`);
    part.values += picture.total;
    part.echoed += picture.echoed;
    part.blankLeast = Math.min(part.blankLeast, picture.blankShare);
    part.crossLeast = Math.min(part.crossLeast, picture.crossCaught);
    picture.distinct.forEach((n, o) => { part.most[o] = Math.max(part.most[o], n); });
    picture.open.forEach((n) => open.add(n));
  }
  part.open = [...open];
  rig.device.destroy();
  return part;
}

/**
 * The lanes added up and held to the run's bars; the lines it returns are the check's own, so one that starts with neither
 * `display halves:` nor `control ok:` is an error and fails the run.
 */
export function sumHalves(parts: HalvesPart[], share: Share): string[] {
  const out = parts.flatMap((p) => p.errors);
  const [head] = parts;
  if (!head) return ['display halves were asked for and no lane ran'];
  if (parts.some((p) => p.displays !== head.displays || p.chosen !== head.chosen || p.carried.join() !== head.carried.join())) out.push('lanes: two lanes of one run cut their displays differently, so their shares do not add up to the whole');
  const sum = (of: (p: HalvesPart) => number) => parts.reduce((n, p) => n + of(p), 0);
  const span = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? `${xs[0]}` : `${Math.min(...xs)} to ${Math.max(...xs)}`);
  const built = sum((p) => p.built), pictures = sum((p) => p.pictures);
  if (built) out.push(`display halves: ${built} of ${head.displays} displays cut in two, both halves compiled and built as pipelines; this adapter grants ${head.limits}, so a cut may carry ${head.budget * CARRY_PER_TARGET} floats; the cuts carry ${span(head.cuts.map((c) => c.floats))} floats on ${span(head.cuts.map((c) => c.targets))} targets`);
  out.push(...parts.flatMap((p) => p.said).map((s) => `display halves: picture ${s}`));
  const most = OUTPUTS.map((_, o) => Math.max(...parts.map((p) => p.most[o])));
  const varied = OUTPUTS.filter((_, o) => most[o] > 1);
  const flat = OUTPUTS.filter((_, o) => most[o] <= 1);
  out.push(`display halves: ${pictures} of ${head.chosen} pictures the same in two passes as in one, ${sum((p) => p.values)} values compared; ${varied.join(' and ') || 'no output'} varied (most distinct values: ${OUTPUTS.map((o, i) => `${o} ${most[i]}`).join(', ')})`);
  if (flat.length > FINALS - OUTPUTS_VARY_MIN) out.push(`outputs: ${flat.join(' and ')} took one value in every picture, so "the same" was said of ${flat.length > 1 ? 'constants' : 'a constant'}`);
  out.push(`display halves: ${sum((p) => p.restored)} of ${head.displays} displays' restores sent a random carry back as it was`);
  out.push(`display halves: ${sum((p) => p.echoed)} of ${sum((p) => p.floats)} carried floats came back through the restores as sent, each turned alone, over ${pictures} pictures`);
  // REACH: every carried name opens somewhere, but those with a reason not to; and those do not.
  const open = new Set(parts.flatMap((p) => p.open));
  const owed = (n: string) => share.of === 1 || OWED_BY_TWO.includes(n) === (share.at === 1);
  const reachable = head.carried.filter((n) => !SHUT[n] && owed(n));
  const missed = reachable.filter((n) => !open.has(n));
  const reopened = head.carried.filter((n) => SHUT[n] && open.has(n));
  const closed = head.carried.filter((n) => SHUT[n] && !open.has(n));
  out.push(`display halves: ${reachable.length - missed.length} of ${reachable.length} names a cut carries change some picture when turned${closed.length ? `; ${closed.join(' ')} cannot (${[...new Set(closed.map((n) => SHUT[n]))].join('; ')})` : ''}`);
  if (share.of > 1) out.push(`display halves: the other ${head.carried.filter((n) => !SHUT[n]).length - reachable.length} names are part ${2 - share.at}'s to open`);
  const gone = OWED_BY_TWO.filter((n) => !head.carried.includes(n) || SHUT[n]);
  if (gone.length) out.push(`reach: OWED_BY_TWO lists ${gone.join(' ')}, which no cut carries, or which SHUT says cannot open`);
  if (missed.length) out.push(`reach: turning ${missed.join(' ')} changed no picture over ${HANDS.length} hands, so the statements that read ${missed.length > 1 ? 'them' : 'it'} ran in neither the one pass nor the two, and a value left out of the carry there would not be seen`);
  if (reopened.length) out.push(`reach: turning ${reopened.join(' ')} changed a picture, and SHUT says it cannot: its reason no longer holds`);
  const blankLeast = Math.min(...parts.map((p) => p.blankLeast)), crossLeast = Math.min(...parts.map((p) => p.crossLeast));
  if (pictures && blankLeast >= BLANK_SHARE_MIN) out.push(`control ok: a second half over a carry never written draws another picture (${(blankLeast * 100).toFixed(0)}% of a picture's values change at least, against ${BLANK_SHARE_MIN * 100}%)`);
  else out.push(`control.carry: a second half over a carry never written changed ${(blankLeast * 100).toFixed(0)}% of a picture's values at least, of ${pictures} pictures; want ${BLANK_SHARE_MIN * 100}%, or the halves were compared with nothing crossing the cut`);
  if (pictures && crossLeast > 0) out.push(`control ok: a restore that reads two channels the wrong way round is caught in every picture, once the first carried float is turned (${crossLeast} carried values wrong at least)`);
  else out.push(`control.restore: an echo with its first two channels crossed, the first carried float turned, came back as asked in one of ${pictures} pictures; the echo cannot tell a wrong restore from a right one`);
  return out;
}
