/**
 * Fractal Tunnel keeps still when the music moves: `npm run tunnelsteady`
 * (PLAN 34a-rev-10, docs/plan/log/2027-01/02-review-briefs.md).
 *
 * The owner's rule is that sound never moves or flashes the whole picture: a
 * drum is a hand at one place. The review of the week of 2026-12-27 read four
 * lines in the tunnel's shader that break it. Its field of view narrows with
 * `bass` (the whole picture zooms), its fold and its mandala pulse with `bass`
 * (every wall moves at once), and its brightness is multiplied by
 * `0.85 + 0.45 * bass + 0.30 * energy` (the whole picture flashes). Only
 * `energy` is real sound in the app today (the lens's `bass` is fed from the
 * Frame Sway dial), which is why nobody saw it pump: the fault waits for the
 * day the bands are wired in.
 *
 * So this check does not go through the app's ear. It draws the lens with the
 * app's own pass (scripts/tunnelsteady-entry.ts) at one fixed moment, once with
 * every sound input at 0 and once more for each input at 1, and compares the
 * pictures pixel by pixel:
 *
 *  - `still`: how much of the picture changed shape, with the two pictures
 *    brought to the same mean brightness first. A response that lives at one
 *    place changes the pixels around that place; a zoom, a fold or a pulse of
 *    the whole tunnel changes nearly all of them. At most a quarter of the
 *    pixels may move (a pixel moves when its colour shifts by more than 8 of
 *    255). On main `bass` moves 86% and `mid` 89%, so the bar is not near
 *    either side: a tile-mean version of this measure read the 5% zoom as 25%
 *    and was dropped for that.
 *  - `bright`: the whole picture's mean brightness. It may not change by more
 *    than a twentieth either way. On main `bass` adds 30% and `energy` 27%.
 *
 * A line is owed per measure, not per input: the list of inputs that miss is
 * in the line's words, and the line holds only when every input holds.
 *
 * The inputs are the seven levels, the spectrum strip, the beat's and the bar's
 * phase (a tunnel that pulsed on the beat would break the rule just the same),
 * and all of them at once, since music does not raise one at a time and two
 * responses under the bar can add to one over it.
 *
 * Controls, which hold on main: the lens drew (it is not the flat grey it was
 * given, and it has detail), two shots with the same inputs are the same
 * picture (so a difference is the input and not the clock or a random seed),
 * and the picture does change with time (so "nothing moved" cannot be a
 * frozen or failed draw).
 *
 * Software WebGPU (the cloud, CI's Linux) and Metal both draw it; the shader
 * is arithmetic on the pixel's own position, so the two agree to well inside
 * the pixel threshold. About five seconds.
 */
import { openLab } from './lab.mjs';

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const CAN_OWE = ['still', 'bright'];
for (const id of owed) if (!CAN_OWE.includes(id)) { console.error(`no owed line is called "${id}" (${CAN_OWE.join(', ')})`); process.exit(2); }

let passed = 0; let failed = 0; let waiting = 0;
const check = (name, ok, detail) => {
  if (ok) passed += 1; else failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) { check(name, ok, detail); return; }
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; it misses in a way the owed fault does not`);
  else { waiting += 1; console.log(`  owed ${name} — ${detail}`); }
};

const LENS = 'fractal-tunnel';
const W = 480; const H = 270;
const SECONDS = 12.5;
/** A pixel has moved when its colour shifts by more than this, of 255, on the mean of the three channels. */
const PIXEL_MOVED = 8;
/** The most of the picture one sound input may move. */
const MOST_MOVED = 0.25;
/** The most the whole picture's mean brightness may change, as a share of itself. */
const MOST_BRIGHTER = 0.05;
const INPUTS = ['bass', 'mid', 'treble', 'level', 'hit', 'onset', 'energy'];
/** The quiet shot's phases are 0.25 of a beat and 0.0625 of a bar; these are the same moment heard half a beat and half a bar on. */
const PHASES = [['the beat\'s phase', { beatPhase: 0.75 }], ['the bar\'s phase', { barPhase: 0.5625 }]];
const EVERYTHING = 'every input at once';
/** The inputs an owed line may miss on: the ones main misses on. Any other input missing is a new fault, and fails. */
const KNOWN_STILL = ['bass', 'mid', 'energy', EVERYTHING];
const KNOWN_BRIGHT = ['bass', 'energy', EVERYTHING];
/**
 * What each input is called inside a lens, for the control that asks whether it arrives there at all: a lens
 * of three lines that paints the whole picture with the one input. The least its brightness must rise, of 255,
 * when the input goes from 0 to 1 (or the phase from 0.25 to 0.75).
 */
const IN_THE_LENS = { bass: 'U.bass', mid: 'U.mid', treble: 'U.treble', level: 'U.level', hit: 'U.hit', onset: 'U.onset', energy: 'U.energy', beatPhase: 'U.beatPos', barPhase: 'U.barPhase' };
const ARRIVED = 40;
const probeLens = (expr) => `fn cartridge(uv: vec2f) -> vec4f { let v = clamp(${expr}, 0.0, 1.0); return vec4f(v, v, v, 1.0); }`;

/** The picture's pixels, its mean brightness and its spread. */
function read(b64) {
  const px = Buffer.from(b64, 'base64');
  let sum = 0; let sq = 0;
  for (let o = 0; o < W * H * 4; o += 4) {
    const luma = 0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2];
    sum += luma; sq += luma * luma;
  }
  const mean = sum / (W * H);
  return { px, mean, spread: Math.sqrt(Math.max(0, sq / (W * H) - mean * mean)) };
}
/**
 * The share of pixels whose colour moved between two pictures, once the second is brought to the first's
 * mean brightness: a flash of the whole picture is the other line's to count, and this one is left with shape.
 */
function moved(a, b) {
  let n = 0; const k = b.mean > 0 ? a.mean / b.mean : 1;
  for (let o = 0; o < W * H * 4; o += 4) {
    const d = (Math.abs(a.px[o] - k * b.px[o]) + Math.abs(a.px[o + 1] - k * b.px[o + 1]) + Math.abs(a.px[o + 2] - k * b.px[o + 2])) / 3;
    if (d > PIXEL_MOVED) n += 1;
  }
  return n / (W * H);
}
const pct = (v) => `${(100 * v).toFixed(0)}%`;

const lab = await openLab({ entry: 'scripts/tunnelsteady-entry.ts' });
try {
  const shot = async (sound = {}, spectrum = 0, seconds = SECONDS, wgsl = undefined) => {
    const r = await lab.page.evaluate((s) => window.tunnelSteady.shot(s), { id: wgsl ? 'tunnelsteady-probe' : LENS, width: W, height: H, seconds, sound, spectrum, wgsl });
    return { ...r, ...(r.drew ? read(r.rgba) : { px: null, mean: 0, spread: 0 }) };
  };

  console.log(`\n${LENS}, ${W} by ${H}, at ${SECONDS} s`);
  const quiet = await shot();
  check('the lens drew a picture', quiet.drew && quiet.errors.length === 0 && quiet.spread > 8,
    quiet.drew ? `mean brightness ${quiet.mean.toFixed(1)} of 255, spread ${quiet.spread.toFixed(1)} (the flat plate under it has none)${quiet.errors.length ? `, GPU errors: ${quiet.errors[0].slice(0, 120)}` : ''}` : `it never drew: ${quiet.errors[0]?.slice(0, 160) ?? 'no shader error reported'}`);
  if (quiet.drew) {
    const again = await shot();
    check('the same inputs give the same picture', again.drew && moved(quiet, again) === 0 && Math.abs(again.mean - quiet.mean) < 0.01, `${pct(moved(quiet, again))} of the pixels moved between two shots of the quiet tunnel`);
    const later = await shot({}, 0, SECONDS + 2);
    check('the tunnel does move with time', later.drew && moved(quiet, later) > 0.5, `${pct(moved(quiet, later))} of the pixels moved over two seconds with no sound`);

    // Does each input reach a lens at all? Without this, a pass that renamed `bass` would leave every
    // picture below the same as the quiet one and both lines green on a tunnel that still pumps.
    const deaf = [];
    for (const [name, expr] of Object.entries(IN_THE_LENS)) {
      const phase = name.endsWith('Phase');
      const low = await shot({ [name]: phase ? 0.25 : 0 }, 0, SECONDS, probeLens(expr));
      const high = await shot({ [name]: phase ? 0.75 : 1 }, 0, SECONDS, probeLens(expr));
      if (!low.drew || !high.drew || low.errors.length || high.errors.length || high.mean - low.mean < ARRIVED) deaf.push(`${name} (${low.drew && high.drew ? `${low.mean.toFixed(0)} to ${high.mean.toFixed(0)} of 255` : (low.errors[0] ?? high.errors[0] ?? 'did not draw').slice(0, 100)})`);
    }
    const stripLens = probeLens('textureSampleLevel(audioTex, samp, vec2f(0.5, 0.25), 0.0).r');
    const stripLow = await shot({}, 0, SECONDS, stripLens); const stripHigh = await shot({}, 255, SECONDS, stripLens);
    if (!stripLow.drew || !stripHigh.drew || stripHigh.mean - stripLow.mean < ARRIVED) deaf.push(`the spectrum strip (${stripLow.mean.toFixed(0)} to ${stripHigh.mean.toFixed(0)} of 255)`);
    check('every sound input reaches a lens', deaf.length === 0, deaf.length ? `a lens that paints with the input alone does not brighten by ${ARRIVED} of 255 for: ${deaf.join(', ')}` : `a lens that paints with one input brightens by more than ${ARRIVED} of 255 for each of the ${Object.keys(IN_THE_LENS).length} inputs and the strip`);

    const rows = [];
    const row = (name, loud) => rows.push({ name, drew: loud.drew, errors: loud.errors, moved: loud.drew ? moved(quiet, loud) : 1, brighter: loud.drew ? loud.mean / quiet.mean - 1 : 0 });
    for (const name of INPUTS) row(name, await shot({ [name]: 1 }));
    row('the spectrum strip', await shot({}, 255));
    for (const [name, sound] of PHASES) row(name, await shot(sound));
    row(EVERYTHING, await shot({ ...Object.fromEntries(INPUTS.map((n) => [n, 1])), beatPhase: 0.75, barPhase: 0.5625 }, 255));
    for (const r of rows) console.log(`    ${r.name.padEnd(19)} moves ${pct(r.moved).padStart(4)} of the picture, brightness ${r.brighter >= 0 ? '+' : ''}${(100 * r.brighter).toFixed(1)}%`);

    // A shot the GPU complained about is not a picture of anything: it fails the line outright, owed or not.
    const allDrew = rows.every((r) => r.drew && r.errors.length === 0);
    const moving = rows.filter((r) => r.moved > MOST_MOVED);
    const flashing = rows.filter((r) => Math.abs(r.brighter) > MOST_BRIGHTER);
    owedCheck('still', `no sound input moves more than ${pct(MOST_MOVED)} of the picture`, allDrew && moving.length === 0,
      allDrew && moving.length > 0 && moving.every((r) => KNOWN_STILL.includes(r.name)),
      !allDrew ? `a shot did not draw cleanly: ${rows.filter((r) => !r.drew || r.errors.length).map((r) => `${r.name}: ${(r.errors[0] ?? 'no picture').slice(0, 100)}`).join('; ')}` : moving.length ? `${moving.map((r) => `${r.name} moves ${pct(r.moved)}`).join(', ')}` : `the most any input moves is ${pct(Math.max(...rows.map((r) => r.moved)))}`);
    owedCheck('bright', `no sound input changes the whole picture's brightness by more than ${pct(MOST_BRIGHTER)}`, allDrew && flashing.length === 0,
      allDrew && flashing.length > 0 && flashing.every((r) => KNOWN_BRIGHT.includes(r.name)),
      !allDrew ? 'a shot did not draw cleanly (see the line above)' : flashing.length ? `${flashing.map((r) => `${r.name} ${r.brighter >= 0 ? '+' : ''}${(100 * r.brighter).toFixed(0)}%`).join(', ')}` : `the most any input changes it is ${(100 * Math.max(...rows.map((r) => Math.abs(r.brighter)))).toFixed(1)}%`);
  }
} finally {
  await lab.close();
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
