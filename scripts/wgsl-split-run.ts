/*
  The run behind `npm run halves` (PLAN 50e-7): which displays are cut, which are drawn, how the work is shared, and the bars the
  run as a whole is held to. What is done to ONE display (its modules, its pictures, its echo) is wgsl-split.ts; the inputs it is
  drawn over are wgsl-split-inputs.ts. This was the end of wgsl-split.ts until PLAN 50e-7f, and moved out when it grew the three
  things below.

  Shared among several pages. Nearly all of the run is software WebGPU compiling a pipeline at its first draw, on one thread, and
  the run went through its pictures one after another on a machine with four processors: on main's first nightly run of it the check
  was stopped at its 20 minutes with nothing said, so it had never once given its answer there. `scripts/wgsl.mjs` now opens a few browsers
  (browsers and not pages: the pages of one browser share its GPU process, and so its one compile at a time) and gives each a lane.
  Every lane cuts every display, since the choice of what to draw is made from all the cuts and takes seconds, does its own share
  of the drawing and building, and returns a tally (`HalvesPart`); `sumHalves` adds the tallies and says the check's lines. The
  bars are read off the sum only: a lane alone cannot know whether an output varied or a value was used somewhere else.

  Held to its reach. The echo proves each value the splitter chose to carry; it cannot see one the splitter wrongly left out, and
  nor can the picture on a path no picture takes. So the run asks of every carried value, by name, that at least one picture
  somewhere changes when it is turned (`REACH` below).
*/
import type { DisplaySplit } from '../src/gpu/displaySplit';
import { CARRY_PER_TARGET } from '../src/gpu/displaySplit';
import { Inputs, NOISE } from './wgsl-split-inputs';
import { BLANK_SHARE_MIN, FINALS, HANDS, OUTPUTS, OUTPUTS_VARY_MIN, OUTPUT_DISTINCT_MIN, cutFor, echoRandom, halvesModules, pictureSame, splitRig, stage, type SplitRig } from './wgsl-split';

/**
 * One display for the run: its label, its text, whether this rig can draw it in one pass (a lean display, yes; the whole one, no,
 * see `choose`), whether it is drawn whatever the others hold (Classic, the look an install opens on), and how far a value of its
 * two-pass picture may be from the one pass's: nothing at all, except on the one display said in `REAL_TEXT_WITHIN`.
 */
export interface Shown { label: string; code: string; draw: boolean; always?: boolean; within?: number }

/** One lane's tally, plain data so it can leave the page it was made in. */
export interface HalvesPart {
  /** What the adapter grants, for the printed line. */
  limits: string;
  /** The most floats a cut may carry there. */
  budget: number;
  /** Displays the run was given and pictures it set out to draw: the same in every lane, or the lanes were not one run. */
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
  /** Every carried scalar's name over all the displays, those that changed a picture of this lane when turned alone, and those that did only over a carry whose every other float was turned too. */
  carried: string[];
  open: string[];
  openTogether: string[];
  /** What a display that is not drawn holds and no drawn one does (`choose`): a thing the splitter writes that no picture asks about. */
  unshown: string[];
  /** Floats and targets of each cut. */
  cuts: { floats: number; targets: number }[];
  said: string[];
  errors: string[];
}

/**
 * The carried names no picture can open, each with the reason. The bar (REACH) is that every other name a cut carries changes some
 * picture when it alone is turned, and that these do not: a name here that opens has lost its reason, and fails until it is taken
 * off. A name that opens only once every other float is turned with it is not open (`openTogether`): the first version counted it
 * so, and it was how `milkGap` passed for a value the pictures watch when no carry a first half writes can show it.
 */
const DYE_THROUGH = 'the light left after the dye is a module variable that every decode sets before it changes it, and the second half reads it only after a decode of its own, so what crosses is always written over; the splitter carries it because it does not follow the order inside a called function';
const GLOW_RED = 'the glow of the dye under a black lamp is blue, with no red in it (`GLOW_BLUE`, plateGlow.ts, whose first number is 0), so what the dye lets through of red is multiplied by nothing';
const MILK_GAP = 'the milk is set back to none (`milkScatter = 0.0`, layer0.ts) as soon as the front plate is laid on its ground, which is before the cut, and with no milk nothing reads its gap; it opens once the milk is turned too';
const SHUT: Record<string, string> = { milkGap: MILK_GAP, 'dyeThrough.x': DYE_THROUGH, 'dyeThrough.y': DYE_THROUGH, 'dyeThrough.z': DYE_THROUGH, 'glowFilter.x': GLOW_RED };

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
  if (whole.split(GAP_READ).length !== 2) throw new Error(`the halves run: the display no longer reads the gap once as \`${GAP_READ}\` (view.ts)`);
  return whole.replace(GAP_READ, 'hi.z * 0.0625,');
}

/**
 * How far the camera's display, cut from the plate's own text with the gap as it is written there, may be from the one pass: two
 * steps of a 32-bit float at 1. Every other display is held to nothing at all. `exactGap` is what lets them be, but on its own it
 * would leave the text the plate really compiles never drawn, and a fault that only shows with the real constant hidden behind the
 * swapped one; so the one display where the two differ is drawn both ways, once exact and once like this (review of this check,
 * 2026-12-25). The worst seen is a single step, 1.2e-7.
 */
export const REAL_TEXT_WITHIN = 2 ** -22;

interface Cut { shown: Shown; split: DisplaySplit }

/** What a cut holds that a picture can be right or wrong about, each as a line: see `choose`. */
function holdsOf(split: DisplaySplit): string[] {
  return [
    ...split.carried.map((v) => `value ${v.scalars.join(' ')}: ${v.type}`),
    ...split.carried.flatMap((v) => v.unsent.map((s) => `unsent ${s}`)),
    ...split.workedOut.map((s) => `statement ${s}`),
  ];
}

/**
 * Which displays are drawn. A picture costs a display's two backend compiles over again (software WebGPU compiles a pipeline at its
 * first draw), 8 to 21 s a display where this was first measured and ten times that on a busy cloud machine, so the run does not
 * draw all of them (all 34 distinct looks' displays were drawn once, when the splitter was written: every one the same in two
 * passes as in one). It draws a display when that one holds something the splitter writes which no display before it has shown:
 *
 *   a value, by name and type, that crosses the cut (a pack line, a load and a restore of its own);
 *   a float of such a value that is NOT sent, because the splitter says nothing past the cut reads it (if something does, it reads
 *   `UNSENT`, and only a picture can say so: the echo asks about what was sent);
 *   a statement one half runs that the one display runs elsewhere, by its text: replayed after the cut, or taken early before it;
 *   a number of statements the second half replays, and a number of `let`s the first half takes early;
 *   a carry full to its last float (32 on eight targets), the packing's edge.
 *
 * The second and third were added after a review (2026-12-25): the count of replayed statements stood for which they were, and two
 * displays that replay ten different ones each looked alike. And what a display that is NOT drawn holds must be held by one that is
 * (`unshown`, an error if there is any): the whole display held four such things, a value, two unsent floats and a replayed
 * statement, each behind two gates that no look opens as a pair, so `runHalves` (wgsl-entry.ts) now cuts those pairs as well.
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
function choose(cuts: Cut[], budget: number): { drawn: Set<Cut>; unshown: string[] } {
  const seen = new Set<string>();
  const drawn = new Set<Cut>();
  // In the order the displays come, the ones always drawn in their own place and not ahead of the rest: ahead, Classic's values are
  // taken off everyone behind it and the cover shrinks, by two displays when this was tried, which is pictures lost for nothing gained.
  for (const c of cuts) {
    if (!c.shown.draw) continue;
    const { split } = c;
    const holds = [...holdsOf(split), `replays ${split.replayed}`, `early ${split.early}`];
    if (split.floats === budget * CARRY_PER_TARGET) holds.push('full');
    const fresh = holds.filter((h) => !seen.has(h));
    if (!fresh.length && !c.shown.always) continue;
    fresh.forEach((h) => seen.add(h));
    drawn.add(c);
  }
  const unshown = new Set(cuts.flatMap((c) => holdsOf(c.split)).filter((h) => !seen.has(h)));
  return { drawn, unshown: [...unshown] };
}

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
 * The drawn displays are dealt to the lanes one at a time, and then the others, so no lane gets all the slow ones.
 */
export async function halvesLane(shown: Shown[], lane: number, lanes: number): Promise<HalvesPart | string> {
  const rig = await splitRig();
  if (typeof rig === 'string') return rig;
  const part: HalvesPart = {
    limits: rig.limits, budget: rig.budget, displays: 0, chosen: 0, built: 0, restored: 0, pictures: 0, values: 0, most: new Array<number>(FINALS).fill(0),
    blankLeast: 1, crossLeast: 1e9, floats: 0, echoed: 0, carried: [], open: [], openTogether: [], unshown: [], cuts: [], said: [], errors: [],
  };
  // A device that is lost says so nowhere else: a pipeline asked of it comes back as if built and its error scopes pop empty, so a
  // lane whose software GPU died on its last display would have counted that one as built and passed (the same review).
  let lost = '';
  void rig.device.lost.then((info) => { lost = `${info.reason}: ${info.message.split('\n')[0]}`; });
  const cuts: Cut[] = [];
  for (const d of shown) {
    try {
      cuts.push({ shown: d, split: cutFor(d.code, rig.budget) });
    } catch (e) {
      // Every lane meets it; one says it.
      if (lane === 0) part.errors.push(`${d.label} split: ${(e as Error).message}`);
    }
  }
  const { drawn, unshown } = choose(cuts, rig.budget);
  const mine = [...drawn, ...cuts.filter((c) => !drawn.has(c))].filter((_, i) => i % lanes === lane);
  // A display the splitter threw on is an error above, and still one this run owed: counted, so that "n of n" cannot come true without it.
  part.displays = shown.length;
  part.chosen = drawn.size;
  part.unshown = unshown;
  part.carried = [...new Set(cuts.flatMap((c) => c.split.carried.flatMap((v) => v.scalars)))];
  part.cuts = cuts.map((c) => ({ floats: c.split.floats, targets: c.split.targets }));
  const inputs = new Inputs(rig.device, NOISE[0]);
  const open = new Set<string>(), openTogether = new Set<string>();
  for (const c of mine) {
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
    const picture = await pictureSame(rig, label, code, c.split, c.shown.within);
    part.floats += picture.floats;
    if (picture.errors.length) { part.errors.push(...picture.errors); continue; }
    part.built++;
    part.pictures++;
    // The time is printed and judged by nobody: it is what the check's `minutes` are read from, display by display. The names say which picture to look at when one stops opening.
    part.said.push(`${picture.said}; ${((performance.now() - asked) / 1000).toFixed(0)} s; open: ${picture.open.join(' ')}${picture.openTogether.length ? `; open only with every other float turned too: ${picture.openTogether.join(' ')}` : ''}`);
    part.values += picture.total;
    part.echoed += picture.echoed;
    part.blankLeast = Math.min(part.blankLeast, picture.blankShare);
    part.crossLeast = Math.min(part.crossLeast, picture.crossCaught);
    picture.distinct.forEach((n, o) => { part.most[o] = Math.max(part.most[o], n); });
    picture.open.forEach((n) => open.add(n));
    picture.openTogether.forEach((n) => openTogether.add(n));
  }
  part.open = [...open];
  part.openTogether = [...openTogether];
  // Everything asked of the device answered, and one turn of the page for the loss to be told, before the lane's own destroy()
  // makes every device a lost one.
  await rig.device.queue.onSubmittedWorkDone().catch(() => undefined);
  await new Promise((done) => setTimeout(done, 50));
  if (lost) part.errors.push(`lane ${lane}: the device was lost during the run (${lost}), so what was asked of it after that was never built or drawn`);
  rig.device.destroy();
  return part;
}

/**
 * The lanes added up and held to the run's bars; the lines it returns are the check's own, so one that starts with neither
 * `display halves:` nor `control ok:` is an error and fails the run.
 */
export function sumHalves(parts: HalvesPart[]): string[] {
  const out = parts.flatMap((p) => p.errors);
  const [head] = parts;
  if (!head) return ['display halves were asked for and no lane ran'];
  if (parts.some((p) => p.displays !== head.displays || p.chosen !== head.chosen || p.budget !== head.budget || JSON.stringify([p.carried, p.cuts, p.unshown]) !== JSON.stringify([head.carried, head.cuts, head.unshown]))) out.push('lanes: two lanes of one run cut their displays differently, so their shares do not add up to the whole');
  const sum = (of: (p: HalvesPart) => number) => parts.reduce((n, p) => n + of(p), 0);
  const span = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? `${xs[0]}` : `${Math.min(...xs)} to ${Math.max(...xs)}`);
  const built = sum((p) => p.built), pictures = sum((p) => p.pictures);
  if (built) out.push(`display halves: ${built} of ${head.displays} displays cut in two, both halves compiled and built as pipelines; this adapter grants ${head.limits}, so a cut may carry ${head.budget * CARRY_PER_TARGET} floats; the cuts carry ${span(head.cuts.map((c) => c.floats))} floats on ${span(head.cuts.map((c) => c.targets))} targets`);
  out.push(...parts.flatMap((p) => p.said).map((s) => `display halves: picture ${s}`));
  const most = OUTPUTS.map((_, o) => Math.max(...parts.map((p) => p.most[o])));
  const varied = OUTPUTS.filter((_, o) => most[o] >= OUTPUT_DISTINCT_MIN);
  const flat = OUTPUTS.filter((_, o) => most[o] < OUTPUT_DISTINCT_MIN);
  out.push(`display halves: ${pictures} of ${head.chosen} pictures the same in two passes as in one, ${sum((p) => p.values)} values compared; ${varied.join(' and ') || 'no output'} varied (most distinct values: ${OUTPUTS.map((o, i) => `${o} ${most[i]}`).join(', ')})`);
  if (flat.length > FINALS - OUTPUTS_VARY_MIN) out.push(`outputs: ${flat.join(' and ')} took fewer than ${OUTPUT_DISTINCT_MIN} values in every picture, so "the same" was said of next to nothing`);
  if (head.unshown.length) out.push(`cover: only displays this run does not draw hold ${head.unshown.map((h) => `\`${h}\``).join(', ')}, so no picture asks whether the splitter has ${head.unshown.length > 1 ? 'them' : 'it'} right; add the lean display that holds ${head.unshown.length > 1 ? 'them' : 'it'} in \`runHalves\` (wgsl-entry.ts)`);
  out.push(`display halves: ${sum((p) => p.restored)} of ${head.displays} displays' restores sent a random carry back as it was`);
  out.push(`display halves: ${sum((p) => p.echoed)} of ${sum((p) => p.floats)} carried floats came back through the restores as sent, each turned alone, over ${pictures} pictures`);
  // REACH: every carried name opens somewhere, but those with a reason not to; and those do not.
  const open = new Set(parts.flatMap((p) => p.open));
  const reachable = head.carried.filter((n) => !SHUT[n]);
  const missed = reachable.filter((n) => !open.has(n));
  // The one thing the wider question is still for: a name no picture opens on its own, whose reader does run.
  const together = new Set(parts.flatMap((p) => p.openTogether));
  const pairOnly = missed.filter((n) => together.has(n));
  const reopened = head.carried.filter((n) => SHUT[n] && open.has(n));
  const closed = head.carried.filter((n) => SHUT[n] && !open.has(n));
  out.push(`display halves: ${reachable.length - missed.length} of ${reachable.length} names a cut carries change some picture when turned alone${closed.length ? `; ${closed.join(' ')} cannot (${[...new Set(closed.map((n) => SHUT[n]))].join('; ')})` : ''}`);
  if (missed.length) out.push(`reach: turning ${missed.join(' ')} alone changed no picture over ${HANDS.length} hands, so a wrong value there would not be seen${pairOnly.length ? `; ${pairOnly.join(' ')} did with every other float turned too, so its reader runs and is waiting on another value` : ''}`);
  if (reopened.length) out.push(`reach: turning ${reopened.join(' ')} changed a picture, and SHUT says it cannot: its reason no longer holds`);
  const blankLeast = Math.min(...parts.map((p) => p.blankLeast)), crossLeast = Math.min(...parts.map((p) => p.crossLeast));
  if (pictures && blankLeast >= BLANK_SHARE_MIN) out.push(`control ok: a second half over a carry never written draws another picture (${(blankLeast * 100).toFixed(0)}% of a picture's values change at least, against ${BLANK_SHARE_MIN * 100}%)`);
  else out.push(`control.carry: a second half over a carry never written changed ${(blankLeast * 100).toFixed(0)}% of a picture's values at least, of ${pictures} pictures; want ${BLANK_SHARE_MIN * 100}%, or the halves were compared with nothing crossing the cut`);
  if (pictures && crossLeast > 0) out.push(`control ok: a restore that reads two channels the wrong way round is caught in every picture, once the first carried float is turned (${crossLeast} carried values wrong at least)`);
  else out.push(`control.restore: an echo with its first two channels crossed, the first carried float turned, came back as asked in one of ${pictures} pictures; the echo cannot tell a wrong restore from a right one`);
  return out;
}
