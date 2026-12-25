/**
 * Each of the liquid's images drawn once on a 120 Hz screen (PLAN 47p-7c-2w),
 * run by `npm run rungs` through `owedLines` and written beside rungs-120.mjs,
 * whose replay it borrows (the real draw gate, step clock and governor).
 *
 * What was reported (the owner, 2026-12-12, on the 120 Hz MacBook Pro): the
 * plate "keeps switching to lower performance", and then it "looks
 * pixelated"; the highest resolution is where the look is. What the Mac had
 * already measured says why. At sixty steps a second a 120 Hz screen draws
 * each image twice (`STEP_RATES` in src/lib/governor.ts: "the pointer and
 * the timing get smoother, the liquid does not"), so the governor, holding
 * the average refresh to 4.47 ms of the 8.3 (53-5b-3), pays for every
 * drawing twice. On the Retina screen a drawing is four times the pixels of
 * the one-pixel page where 47p-7c-2r measured the Mac's looks, and the Retina
 * rows (47p-7c-2q, 12-08) found Lava Lamp and Chemical Clock drawn at one
 * pixel, which on that screen is one pixel in four of what it shows: the
 * "pixelated". The fix (lib/drawGate.ts `onceAnImage`) draws each image
 * once on a 120 or 240 Hz screen while the solver steps sixty or fewer: the
 * frames the governor is fed are then 16.7 ms apart, it prices the plate
 * against the 11 ms every 60 Hz Mac is held to, and what the second drawing
 * cost goes to the grid and the pixels.
 *
 * The lines, each the feature and not a moment of it:
 *
 *   1. The gate the app builds (`imageGate`), two seconds of stamps per
 *      screen: it judges 120, 120.5 and 240 Hz screens as image screens and
 *      60, 90, 144 and 165 Hz not; at sixty steps it draws sixty a second on
 *      the first, every one two (or four) refreshes after the last, and every
 *      refresh on the others, where a 60 Hz ceiling would drop images (90
 *      Hz: 45 draws for 60 steps) or draw some twice; every refresh at 120
 *      steps, with the page pinned at `?steps=120` while the governor sits
 *      at sixty, while a take records (`holdEveryRefresh`), and with
 *      `?draws=every`; and sixty again once the take ends. A gate built
 *      without a step rate (main's, and the wall's checks') draws every
 *      refresh everywhere. (1b, 19ak-77c: the Dawn plate checks' asks have
 *      no screen, and with the flags they send every one is drawn.)
 *   2. The owner's Retina ladder on the 120.5 Hz screen, replayed with the
 *      Mac's own costs for Lava Lamp and Chemical Clock (47p-7c-2n, 12-07:
 *      a 768² step 5.7 and 3.5 ms, a one-pixel drawing 1.3 and 1.2, the
 *      drawing scaled by its pixels, four times at two): drawn every
 *      refresh, as main draws, both end at one pixel, as the Mac found them;
 *      drawn once an image, both end at two pixels, and the Clock at 768²,
 *      with no step skipped and every image held one step's time after the
 *      opening, at two stamp scatters (0 and ±0.05 ms, rungs-120.mjs says
 *      why). Main's way from the opening rung spends what it has on 120
 *      steps a second, the same picture moving more often, and never the
 *      pixels. Once an image is also run from 768² at two pixels (a climbed
 *      or remembered top) and holds it. Main's way from there is printed and
 *      not judged: the replay holds the loop for a frame's cost and has no
 *      GPU queue, so a plate overloaded at 120 Hz simply runs at 60 in it,
 *      where on the Mac its GPU falls behind and the lag takes it down
 *      (47p-7c-2n); that is the Mac's to show (`npm run toprung`). The drawing's cost by pixels is a model and named as one;
 *      the Mac's answer is `npm run toprung` (scripts/toprung.mjs), both
 *      ways on the same machine.
 *   3. And at 60 Hz the gate changes nothing: it does not judge the screen
 *      an image screen, and every 46e machine (Poster, the light plate,
 *      Classic, feather) makes the same moves, to the second, through the
 *      app's gate and main's.
 */
import { replayAt } from './rungs-120.mjs';
import { imageGate, holdEveryRefresh } from '../src/lib/drawGate';
import { helperQuery, helperQueryBefore } from './helperdraws.mjs';

/** Stamps of `seconds` of a `hz` screen, rounded to 0.1 ms as Chrome's are. */
const stampsOf = (hz, seconds) => Array.from({ length: Math.floor(seconds * hz) }, (_, i) => Math.round((i * 1000) / hz * 10) / 10);
/** The opening: the gate has no refresh to judge until its eight gaps. */
const OPENING_MS = 200;

export function linesImages({ check, ladderAt, QualityGovernor, DrawGate }) {
  const seen = (r) => `${r.grid}²@${r.dpr}`;

  // ── 1. The gate ──
  // `rate` the governor's step rate (null: a gate built without one, main's); `search` the page's address; `hold` a take recording through the middle second.
  const drawsAt = (hz, rate, { search = '', hold = false } = {}) => {
    const gate = rate === null ? new DrawGate('wall') : imageGate({ current: { stepRate: rate } }, null, search);
    const drawn = [];
    const stamps = stampsOf(hz, 3);
    for (const t of stamps) {
      if (hold) holdEveryRefresh('recording', t >= 1000 && t < 2000);
      if (gate.offer('frame', t)) drawn.push(t);
    }
    holdEveryRefresh('recording', false);
    const inWindow = (a, b) => drawn.filter((t) => t >= a && t < b);
    const gaps = (ts) => [...new Set(ts.slice(1).map((t, i) => Math.round(t - ts[i])))];
    const w = inWindow(OPENING_MS, 1000);
    return { screen: gate.imageScreen(), perS: w.length / ((1000 - OPENING_MS) / 1000), gaps: gaps(w), held: inWindow(1000, 2000).length, after: inWindow(2000, 3000).length };
  };
  const screens = [60, 90, 120, 120.5, 144, 165, 240];
  const images = new Set([120, 120.5, 240]);
  const at60 = Object.fromEntries(screens.map((hz) => [hz, drawsAt(hz, 60)]));
  const main = Object.fromEntries(screens.map((hz) => [hz, drawsAt(hz, null)]));
  const at120 = drawsAt(120.5, 120);
  const pinned = drawsAt(120.5, 60, { search: '?steps=120' });
  const pinned60 = drawsAt(120.5, 60, { search: '?steps=60' });
  const every = drawsAt(120.5, 60, { search: '?draws=every' });
  const take = drawsAt(120.5, 60, { hold: true });
  const near = (x, want) => Math.abs(x - want) <= 2;
  const even = (r, refreshes, hz) => r.gaps.length === 1 && Math.abs(r.gaps[0] - (refreshes * 1000) / hz) <= 1;
  check('47p-7c-2w: the app\'s draw gate judges 120, 120.5 and 240 Hz image screens and draws each image once there at sixty steps (sixty a second, evenly); every refresh on 60, 90, 144 and 165 Hz, at 120 steps, pinned at ?steps=120, while a take records (sixty again after it), with ?draws=every, and for a gate built without a step rate',
    screens.every((hz) => at60[hz].screen === images.has(hz))
      && near(at60[120].perS, 60) && even(at60[120], 2, 120) && near(at60[120.5].perS, 60.25) && even(at60[120.5], 2, 120.5)
      && near(at60[240].perS, 60) && even(at60[240], 4, 240)
      && [60, 90, 144, 165].every((hz) => near(at60[hz].perS, hz))
      && near(at120.perS, 120.5) && near(pinned.perS, 120.5) && near(pinned60.perS, 60.25) && near(every.perS, 120.5)
      && near(take.held, 120.5) && near(take.after, 60.25) && near(take.perS, 60.25)
      && screens.every((hz) => near(main[hz].perS, hz)),
    `sixty steps: ${screens.map((hz) => `${hz} Hz ${at60[hz].screen ? 'image screen' : 'not'} ${at60[hz].perS.toFixed(1)}/s (gaps ${at60[hz].gaps.join('/')} ms)`).join(', ')}; on 120.5 Hz: 120 steps ${at120.perS.toFixed(1)}/s, ?steps=120 ${pinned.perS.toFixed(1)}/s, ?steps=60 ${pinned60.perS.toFixed(1)}/s, ?draws=every ${every.perS.toFixed(1)}/s, a take ${take.perS.toFixed(1)} → ${take.held} → ${take.after}/s; main's gate: ${screens.map((hz) => `${hz} Hz ${main[hz].perS.toFixed(1)}/s`).join(', ')}`);

  // ── 1b. The Dawn plate's checks have no screen (19ak-77c) ──
  // enginehelper, enginehop and helperfilm ask the helper for the next frame
  // as soon as the last answers and count the draws. On the MacBook Pro an
  // answer takes about a refresh of a fast screen, so with the page flags they
  // had the gate above kept one ask in two (or three in four) and the counts
  // came up short on that Mac alone: 1 wall frame of 4, 28 film frames of 30.
  // This line is the gate's side of that, on the checks' own flags: asks a
  // 120 or 240 Hz refresh apart with the flags as they were are drawn sixty a
  // second, and with the flags the checks send now (scripts/helperdraws.mjs,
  // `NO_DISPLAY`) every one is drawn. The first half is the control: were it
  // to read 120 and 240 the flag would be doing nothing and the reds were
  // something else. What the MacBook Pro's asks really are is its shard's to
  // print (each check's "draws asked ... apart" line), not this line's.
  const asks = [120, 240].flatMap((hz) => ['', '&steps=60'].map((more) => ({ hz, more, before: drawsAt(hz, 60, { search: helperQueryBefore(more) }), now: drawsAt(hz, 60, { search: helperQuery(more) }) })));
  check('19ak-77c: the Dawn plate checks\' asks, a 120 or 240 Hz refresh apart with no screen behind them, are each drawn with the flags the checks send (120 and 240 a second); with the flags they had the gate kept all but sixty a second',
    asks.every((a) => near(a.before.perS, 60) && a.before.screen && near(a.now.perS, a.hz) && near(a.now.held, a.hz) && near(a.now.after, a.hz)),
    asks.map((a) => `${a.hz} Hz asks, ${helperQuery(a.more)}: ${a.now.perS.toFixed(1)}/s (before, ${helperQueryBefore(a.more)}: ${a.before.perS.toFixed(1)}/s, gaps ${a.before.gaps.join('/')} ms)`).join('; '));

  // ── 2. The owner's Retina screen ──
  const { rungs: retina, start } = ladderAt('local', 'strong', 2);
  const top = retina.findIndex((r) => r.grid === 768 && r.dpr === 2);
  const onMac = (step768, draw1x) => (rung) => ({ draw: draw1x * rung.dpr ** 2, step: step768 * (rung.grid / 768) ** 2 });
  const looks = [{ name: 'Lava Lamp', machine: onMac(5.7, 1.3) }, { name: 'Chemical Clock', machine: onMac(3.5, 1.2) }];
  const run = (machine, from, images, jitter) => replayAt({ QualityGovernor, DrawGate, ladder: retina, start: from, machine, hz: 120.5, seconds: 120, jitter, images });
  const runs = looks.flatMap((l) => [start, top].flatMap((from) => [0, 0.05].map((jitter) => ({ ...l, from, jitter, every: run(l.machine, from, false, jitter), once: run(l.machine, from, true, jitter) }))));
  const text = (r) => `${seen(r.g.rung)} ${r.g.stepRate}/s, ${r.skipped} skipped, ${r.uneven}/${r.holds} uneven, ${Math.round(r.drawn / 120)} draws/s`;
  check('47p-7c-2w: on the owner\'s 120 Hz Retina screen, with the Mac\'s costs, Lava Lamp and Chemical Clock drawn every refresh end at one pixel and 120 steps; drawn once an image, from the opening rung or from 768² at two, both end at two pixels, the Clock at 768², sixty draws a second, no step skipped and every image held one step',
    top === 0 && start !== top
      && runs.filter((r) => r.from === start).every((r) => r.every.g.rung.dpr === 1 && r.every.g.stepRate === 120)
      && runs.every((r) => r.once.g.rung.dpr === 2 && r.once.g.stepRate === 60 && r.once.skipped === 0 && r.once.uneven === 0 && Math.abs(r.once.drawn / 120 - 60) <= 1)
      && runs.filter((r) => r.name === 'Chemical Clock').every((r) => r.once.g.rung.grid === 768),
    `ladder ${retina.map(seen).join(' ')}, opens ${seen(retina[start])}; ${runs.map((r) => `${r.name} from ${seen(retina[r.from])} ±${r.jitter}: every ${text(r.every)} | once ${text(r.once)}`).join('; ')}`);

  // ── 3. At 60 Hz nothing changes ──
  const poster = (rung, rate) => ({ draw: 4.0 * rung.dpr ** 2, step: rung.grid === 768 ? 25.1 : rung.grid === 512 ? (rate === 60 ? 9.8 : 8.2) : 8.2 * (rung.grid / 512) ** 2, share: 1 / 8 });
  const machines = [
    { name: 'Poster', machine: poster },
    { name: 'light', machine: (rung) => ({ draw: 1.5 * rung.dpr ** 2, step: 2.5 * (rung.grid / 512) ** 2 }) },
    { name: 'Classic', machine: (rung) => ({ draw: 5.8 * rung.dpr ** 2, step: 7.1 * (rung.grid / 512) ** 2 }) },
    { name: 'feather', machine: (rung) => ({ draw: 0.6 * rung.dpr ** 2, step: 0.8 * (rung.grid / 512) ** 2 }) },
  ];
  const moveText = (r) => r.moves.map((m) => `${m.at.toFixed(1)}s ${seen(retina[m.index])} ${m.stepRate}/s`).join(' → ') || 'no moves';
  const pairs = machines.map((m) => ({ ...m, a: replayAt({ QualityGovernor, DrawGate, ladder: retina, start, machine: m.machine, hz: 60, seconds: 120 }), b: replayAt({ QualityGovernor, DrawGate, ladder: retina, start, machine: m.machine, hz: 60, seconds: 120, images: true }) }));
  check('47p-7c-2w: at 60 Hz the app\'s gate is not an image screen and changes nothing: every machine makes the same moves at the same times and draws the same frames as through main\'s',
    !at60[60].screen && pairs.every((p) => moveText(p.a) === moveText(p.b) && p.a.drawn === p.b.drawn),
    pairs.map((p) => `${p.name}: ${moveText(p.b)}, ${p.b.drawn} draws${moveText(p.a) === moveText(p.b) && p.a.drawn === p.b.drawn ? '' : ` (main's: ${moveText(p.a)}, ${p.a.drawn})`}`).join('; '));
}
