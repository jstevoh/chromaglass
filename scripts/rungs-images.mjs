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
 *   1. The gate's arithmetic, two seconds of stamps per screen: sixty draws
 *      a second on 120, 120.5 and 240 Hz at sixty steps, every one two (or
 *      four) refreshes after the last; every refresh at 120 steps; every
 *      refresh on 60, 90, 144 and 165 Hz, where a 60 Hz ceiling would drop
 *      images (90 Hz: 45 draws for 60 steps) or draw some twice; and every
 *      refresh everywhere for a gate nobody told the step rate (the wall's
 *      checks build their gates so), which is main's gate.
 *   2. The owner's Retina ladder on the 120.5 Hz screen, replayed with the
 *      Mac's own costs for Lava Lamp and Chemical Clock (47p-7c-2n, 12-07:
 *      a 768² step 5.7 and 3.5 ms, a one-pixel drawing 1.3 and 1.2, the
 *      drawing scaled by its pixels, four times at two): drawn every
 *      refresh, as main draws, both end at one pixel, as the Mac found them;
 *      drawn once an image, both end at two pixels, and the Clock at 768²,
 *      with no step skipped and every image held one step's time after the
 *      opening. The drawing's cost by pixels is a model and named as one;
 *      the Mac's answer is `npm run toprung` (scripts/toprung.mjs), both
 *      ways on the same machine.
 *   3. And at 60 Hz the gate changes nothing: every 46e machine (Poster,
 *      the light plate, Classic, feather) makes the same moves, to the
 *      second, with the step rate told or not.
 */
import { replayAt } from './rungs-120.mjs';

/** Stamps of `seconds` of a `hz` screen, rounded to 0.1 ms as Chrome's are. */
const stampsOf = (hz, seconds) => Array.from({ length: Math.floor(seconds * hz) }, (_, i) => Math.round((i * 1000) / hz * 10) / 10);

export function linesImages({ check, ladderAt, QualityGovernor, DrawGate }) {
  const seen = (r) => `${r.grid}²@${r.dpr}`;

  // ── 1. The gate ──
  const drawsAt = (hz, rate) => {
    const gate = new DrawGate();
    if (rate !== null) gate.stepRate = () => rate;
    const drawn = [];
    for (const t of stampsOf(hz, 2)) if (gate.offer('frame', t)) drawn.push(t);
    // After the gate has its eight gaps (the first eight refreshes are drawn whatever the screen).
    const after = drawn.filter((t) => t > 200);
    const gaps = after.slice(1).map((t, i) => t - after[i]);
    return { perS: drawn.length / 2, gaps: [...new Set(gaps.map((g) => Math.round(g)))] };
  };
  const screens = [60, 90, 120, 120.5, 144, 165, 240];
  const at60 = Object.fromEntries(screens.map((hz) => [hz, drawsAt(hz, 60)]));
  const at120 = drawsAt(120, 120);
  const told = Object.fromEntries(screens.map((hz) => [hz, drawsAt(hz, null)]));
  const near = (x, want) => Math.abs(x - want) <= 4;   // the opening's eight refreshes, drawn every one
  const even = (r, refreshes, hz) => r.gaps.length === 1 && Math.abs(r.gaps[0] - (refreshes * 1000) / hz) <= 1;
  check('47p-7c-2w: at sixty steps the draw gate draws each image once on a 120, 120.5 and 240 Hz screen (sixty draws a second, evenly), every refresh at 120 steps, and every refresh on 60, 90, 144 and 165 Hz or when not told the step rate',
    near(at60[120].perS, 60) && even(at60[120], 2, 120) && near(at60[120.5].perS, 60.25) && even(at60[120.5], 2, 120.5)
      && near(at60[240].perS, 60) && even(at60[240], 4, 240)
      && near(at120.perS, 120)
      && [60, 90, 144, 165].every((hz) => near(at60[hz].perS, hz))
      && screens.every((hz) => near(told[hz].perS, hz)),
    `sixty steps: ${screens.map((hz) => `${hz} Hz ${at60[hz].perS}/s (gaps ${at60[hz].gaps.join('/')} ms)`).join(', ')}; 120 steps on 120 Hz ${at120.perS}/s; untold: ${screens.map((hz) => `${hz} Hz ${told[hz].perS}/s`).join(', ')}`);

  // ── 2. The owner's Retina screen ──
  const { rungs: retina, start } = ladderAt('local', 'strong', 2);
  const onMac = (step768, draw1x) => (rung) => ({ draw: draw1x * rung.dpr ** 2, step: step768 * (rung.grid / 768) ** 2 });
  const looks = [{ name: 'Lava Lamp', machine: onMac(5.7, 1.3) }, { name: 'Chemical Clock', machine: onMac(3.5, 1.2) }];
  const run = (machine, images, seed) => replayAt({ QualityGovernor, DrawGate, ladder: retina, start, machine, hz: 120.5, seconds: 120, seed, images });
  const runs = looks.flatMap((l) => [1, 2].map((seed) => ({ ...l, seed, every: run(l.machine, false, seed), once: run(l.machine, true, seed) })));
  const text = (r) => `${seen(r.g.rung)} ${r.g.stepRate}/s, ${r.moves.length} moves, ${r.skipped} skipped, ${r.uneven}/${r.holds} uneven, ${Math.round(r.drawn / 120)} draws/s`;
  check('47p-7c-2w: on the owner\'s 120 Hz Retina screen, with the Mac\'s costs, Lava Lamp and Chemical Clock drawn every refresh end at one pixel; drawn once an image both end at two pixels, the Clock at 768², with no step skipped and every image held one step',
    retina[0].grid === 768 && retina[0].dpr === 2
      && runs.every((r) => r.every.g.rung.dpr === 1)
      && runs.every((r) => r.once.g.rung.dpr === 2 && r.once.skipped === 0 && r.once.uneven === 0)
      && runs.filter((r) => r.name === 'Chemical Clock').every((r) => r.once.g.rung.grid === 768),
    `ladder ${retina.map(seen).join(' ')} from ${seen(retina[start])}; ${runs.map((r) => `${r.name} seed ${r.seed}: every ${text(r.every)} | once ${text(r.once)}`).join('; ')}`);

  // ── 3. At 60 Hz nothing changes ──
  const { rungs: ladder, start: start60 } = ladderAt('local', 'strong', 2);
  const poster = (rung, rate) => ({ draw: 4.0 * rung.dpr ** 2, step: rung.grid === 768 ? 25.1 : rung.grid === 512 ? (rate === 60 ? 9.8 : 8.2) : 8.2 * (rung.grid / 512) ** 2, share: 1 / 8 });
  const machines = [
    { name: 'Poster', machine: poster },
    { name: 'light', machine: (rung) => ({ draw: 1.5 * rung.dpr ** 2, step: 2.5 * (rung.grid / 512) ** 2 }) },
    { name: 'Classic', machine: (rung) => ({ draw: 5.8 * rung.dpr ** 2, step: 7.1 * (rung.grid / 512) ** 2 }) },
    { name: 'feather', machine: (rung) => ({ draw: 0.6 * rung.dpr ** 2, step: 0.8 * (rung.grid / 512) ** 2 }) },
  ];
  const moveText = (r) => r.moves.map((m) => `${m.at.toFixed(1)}s ${seen(ladder[m.index])} ${m.stepRate}/s`).join(' → ') || 'no moves';
  const pairs = machines.map((m) => ({ ...m, a: replayAt({ QualityGovernor, DrawGate, ladder, start: start60, machine: m.machine, hz: 60, seconds: 120 }), b: replayAt({ QualityGovernor, DrawGate, ladder, start: start60, machine: m.machine, hz: 60, seconds: 120, images: true }) }));
  check('47p-7c-2w: at 60 Hz the gate told the step rate changes nothing: every machine makes the same moves at the same times and draws the same frames',
    pairs.every((p) => moveText(p.a) === moveText(p.b) && p.a.drawn === p.b.drawn),
    pairs.map((p) => `${p.name}: ${moveText(p.b)}, ${p.b.drawn} draws${moveText(p.a) === moveText(p.b) && p.a.drawn === p.b.drawn ? '' : ` (untold: ${moveText(p.a)}, ${p.a.drawn})`}`).join('; '));
}
