#!/usr/bin/env node
/**
 * Does a played melody draw itself across the plate?
 *
 *   npm run melody        (node only)
 *
 * PLAN 24.3-place. What this asserts is the feature, not a moment of a plate:
 * a tune of known notes goes through the real analyser's arithmetic
 * (`analysePcm`, as the show's ear reads it) and the walk (lib/melodyWalk.ts)
 * hears the readings the way the visualizer's loop does, and what comes out
 * is the drops it would let go of.
 *
 *   1. A rising scale of 17 notes, a kick under it on every beat: one drop per
 *      note the ear called (not one per kick), each on the note that was
 *      played (within a semitone), and across the plate in pitch order: the
 *      x of the drops never goes backward, and the top note is more than half
 *      the line away from the bottom one.
 *   2. Why a drop waits for its pitch: the same readings placed on the onset's
 *      own reading put a good share of the drops on the note before. The
 *      waiting version has to be the better one by a margin, or the wait is
 *      doing nothing.
 *   3. A kick and a snare alone lay nothing, and the walk counts the note
 *      onsets the drums called, so the rule is seen working.
 *   4. A hard note is a bigger drop than a soft one (the strength it carries),
 *      and a tune that returns to a note returns to its place.
 *   5. At thirty readings a second the median takes twice as long to turn, and
 *      the reading says so (`pitchSettleS`); the drops are still on the notes.
 *   6. Silence, and no reading, lay nothing; every drop is on the plate; every
 *      look's line is on the plate and the two named looks have their own.
 */
import { analysePcm } from '../src/lib/audioFeatures.ts';
import { MelodyWalk, MELODY_LINES, DEFAULT_MELODY_LINE, melodyLine, fifthsPlace, SCALE_LOW, SCALE_HIGH } from '../src/lib/melodyWalk.ts';
import { frameLoopSource } from './frameloop-source.mjs';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : 'n/a');

const SR = 44100;
/** How near a drop's pitch must be to the played note: the analyser's bins are 43 Hz, a semitone and a half at 300 Hz. */
const TOL = 1.5;

/** A plucked note: five harmonics, a 10 ms attack, a two-second-ish decay, so the next one is a new arrival. */
function tone(pcm, t0, dur, midi, amp) {
  const f = 440 * 2 ** ((midi - 69) / 12);
  const n0 = Math.round(t0 * SR), n1 = Math.min(pcm.length, Math.round((t0 + dur) * SR));
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    const env = Math.min(1, t / 0.01) * Math.exp(-t * 2.5);
    let s = 0;
    for (let h = 1; h <= 5; h++) s += Math.sin(2 * Math.PI * f * h * t) / h;
    pcm[n] += amp * env * s * 0.4;
  }
}
/** A kick: a sine falling from 125 to 45 Hz, decaying to nothing over 0.4 s (cut at 150 ms it ended in a click, which called a note onset of its own 150 ms after the kick: the review of #537 read it as a held note laying a second drop). */
function kick(pcm, t0, amp = 0.9) {
  const n0 = Math.round(t0 * SR), n1 = Math.min(pcm.length, n0 + Math.round(0.4 * SR));
  let ph = 0;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    ph += 2 * Math.PI * (45 + 80 * Math.exp(-t * 30)) / SR;
    pcm[n] += amp * Math.exp(-t * 18) * Math.sin(ph);
  }
}
/** A snare: noise through a 1.5 to 5 kHz crack and a 190 Hz body, 120 ms. */
function snare(pcm, t0, amp = 0.7, seed = 7) {
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 - 0.5; };
  const n0 = Math.round(t0 * SR), n1 = Math.min(pcm.length, n0 + Math.round(0.12 * SR));
  let lp = 0;
  for (let n = n0; n < n1; n++) {
    const t = (n - n0) / SR;
    lp += (rnd() - lp) * 0.6;
    pcm[n] += amp * Math.exp(-t * 28) * ((rnd() - lp) * 1.4 + 0.4 * Math.sin(2 * Math.PI * 190 * t));
  }
}

/** The loop's way of hearing: every reading in turn, or only every `every`th, as a plate drawing slower than the ear is handed. */
function walkOver(readings, { every = 1, settle = true, line = DEFAULT_MELODY_LINE } = {}) {
  const walk = new MelodyWalk();
  const drops = [];
  readings.forEach((r, i) => {
    if (i % every) return;
    // The un-waiting variant: say the pitch is settled the moment the onset lands.
    const heard = settle ? r : { ...r, pitchSettleS: 0 };
    for (const d of walk.update(heard, line)) drops.push(d);
  });
  return { walk, drops };
}

/** Which played note a drop belongs to: the one whose start is the last at or before the drop's onset. */
function noteOf(drop, notes) {
  let best = null;
  for (const n of notes) if (n.t <= drop.at + 0.1 && (!best || n.t > best.t)) best = n;
  return best;
}

// ── 1. A scale, a kick under it ────────────────────────────────────────────

console.log('A rising scale with a kick on the beat');
const SCALE = [57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81];
const notes = SCALE.map((m, i) => ({ t: 0.3 + i * 0.5, m }));
/** The scale with a kick every beat at `kickAt` seconds from each note (null: none) and a snare on the backbeat. */
function scaleWith({ kickAt = -0.1, backbeat = true } = {}) {
  const pcm = new Float32Array(SR * (SCALE.length * 0.5 + 1));
  for (const n of notes) tone(pcm, n.t, 0.5, n.m, 0.6);
  if (kickAt !== null) for (let t = 0.3 + kickAt; t < pcm.length / SR - 0.3; t += 0.5) kick(pcm, Math.max(0, t));
  if (backbeat) for (let t = 0.65; t < pcm.length / SR - 0.3; t += 1.0) snare(pcm, t);
  return pcm;
}
/** How many of the scale's notes got a drop on that note (within TOL), and how many drops sat on no note. */
function score(drops) {
  const hit = new Set();
  let wrong = 0;
  for (const d of drops) {
    const n = noteOf(d, notes);
    if (n && Math.abs(d.pitch - n.m) <= TOL) hit.add(n.m); else wrong++;
  }
  return { hit: hit.size, wrong };
}
// Kicks at 120 bpm a tenth of a second before each note, and a snare on the backbeat: close to the notes but not on them.
const pcm = scaleWith();
const r60 = analysePcm(pcm, SR, 60);
const { walk, drops } = walkOver(r60);
const placed = drops.map((d) => ({ d, n: noteOf(d, notes) }));
const right = placed.filter(({ d, n }) => n && Math.abs(d.pitch - n.m) <= TOL).length;
const kicks = Math.floor((pcm.length / SR - 0.5) / 0.5);
check('one drop for more than half the notes, never one per kick',
  drops.length > SCALE.length / 2 && drops.length <= SCALE.length, `${drops.length} drops for ${SCALE.length} notes and ${kicks} kicks`);
check('each drop is on the note that was played (within a semitone and a half)',
  right >= drops.length * 0.9, `${right} of ${drops.length}`);
const xs = drops.map((d) => d.x);
const backward = xs.filter((x, i) => i > 0 && x < xs[i - 1] - 1e-9).length;
check('they step across the plate in pitch order: x never goes back',
  backward === 0, `${backward} steps back of ${xs.length - 1}; x ${xs.map(f2).join(' ')}`);
const run = Math.max(...xs) - Math.min(...xs);
check('the top of the scale is over half the line from the bottom',
  run > 0.5 * (DEFAULT_MELODY_LINE.x1 - DEFAULT_MELODY_LINE.x0), `${f2(run)} of ${f2(DEFAULT_MELODY_LINE.x1 - DEFAULT_MELODY_LINE.x0)}`);

// ── 1b. A kick on the note, and a scale with no drums ───────────────────────

console.log('\nThe kick where the note is, and no drums');
/*
  The kick a tenth ahead of each note is outside the drum window, so it never
  asks what a kick ON a note does, the commonest thing in the music (a kick
  with the bass or the lead on the downbeat). The review of #537 ran it: a
  veto laid 0 of 15 notes on the note and 7 (2 wrong) 30 ms off it.
*/
for (const [label, at, need] of [['on the note', 0, 6], ['30 ms before it', -0.03, 1], ['30 ms after it', 0.03, 6], ['20 ms after it', 0.02, 6], ['40 ms after it', 0.04, 6], ['no kick, no snare', null, 11]]) {
  const got = walkOver(analysePcm(scaleWith({ kickAt: at, backbeat: at !== null }), SR, 60)).drops;
  const sc = score(got);
  /*
    Drops against notes by count, not by the set of notes hit: a held note
    that lays a second drop 150 ms later is still "a note hit" to score(), and
    the review of #537 found 5 to 6 of them with the kick 20 or 40 ms after.
    That was the synthetic kick, cut at 150 ms so that it ended in a click
    which called an onset of its own; the kick now decays to nothing and the
    rows count 13 drops for 13 notes. The kick 30 ms BEFORE a note is the weak
    row and stays weak: a kick 8 dB over the lead, starting just ahead of it,
    hides the note's rise in the note band (1 of 15 called; PLAN
    24.3-place-2). It is asserted at 1, the number it measures, not at
    "most".
  */
  check(`a scale with the kick ${label}: at least ${need} of the notes lay a drop, none off the note, never more drops than notes`,
    sc.hit >= need && sc.wrong === 0 && got.length <= SCALE.length, `${sc.hit} of ${SCALE.length} notes, ${got.length} drops, ${sc.wrong} off the note`);
}

// ── 2. Why a drop waits ────────────────────────────────────────────────────

console.log('\nWhy a drop waits for its pitch');
const eager = walkOver(r60, { settle: false });
const eagerRight = eager.drops.filter((d) => { const n = noteOf(d, notes); return n && Math.abs(d.pitch - n.m) <= TOL; }).length;
check('read on the onset itself, the pitch is the note before more often than not',
  eagerRight < eager.drops.length * 0.7 && right - eagerRight >= 4,
  `placed on the onset: ${eagerRight} of ${eager.drops.length} on the note; after the settle: ${right} of ${drops.length}`);

// ── 3. Drums are not notes ─────────────────────────────────────────────────

console.log('\nDrums alone');
const dpcm = new Float32Array(SR * 8);
for (let t = 0.2; t < 7.5; t += 0.5) kick(dpcm, t);
for (let t = 0.45; t < 7.5; t += 1.0) snare(dpcm, t);
const drummed = walkOver(analysePcm(dpcm, SR, 60));
check('a kick and a snare lay no drops', drummed.drops.length === 0, `${drummed.drops.length} drops in 8 s of drums`);
check('the walk saw the drums\' note onsets and turned them away (no pitch under them, or none that moved)',
  drummed.walk.drummed + drummed.walk.unpitched > 0, `${drummed.walk.drummed} given to a drum, ${drummed.walk.unpitched} with no pitch`);

// ── 4. Strength and return ─────────────────────────────────────────────────

console.log('\nHard and soft, and coming back');
const tune = [{ m: 60, a: 0.15 }, { m: 67, a: 0.6 }, { m: 72, a: 0.15 }, { m: 67, a: 0.6 }, { m: 60, a: 0.15 }, { m: 72, a: 0.6 }];
const tpcm = new Float32Array(SR * (tune.length * 0.6 + 1));
const tnotes = tune.map((n, i) => ({ t: 0.3 + i * 0.6, m: n.m }));
tune.forEach((n, i) => tone(tpcm, tnotes[i].t, 0.6, n.m, n.a));
const t = walkOver(analysePcm(tpcm, SR, 60));
const by = (m) => t.drops.filter((d) => { const n = noteOf(d, tnotes); return n && n.m === m; });
const soft = t.drops.filter((d) => { const n = noteOf(d, tnotes); return n && tune.find((q, i) => tnotes[i] === n)?.a === 0.15; });
const hard = t.drops.filter((d) => { const n = noteOf(d, tnotes); return n && tune.find((q, i) => tnotes[i] === n)?.a === 0.6; });
const mean = (a) => a.reduce((s, d) => s + d.strength, 0) / Math.max(1, a.length);
check('a hard note is a bigger drop than a soft one',
  soft.length > 0 && hard.length > 0 && mean(hard) > mean(soft) + 0.05, `soft ${f2(mean(soft))} (${soft.length}), hard ${f2(mean(hard))} (${hard.length})`);
const g = by(67);
check('a note it comes back to is a place it comes back to',
  g.length === 2 && Math.abs(g[0].y - g[1].y) < 1e-9, `G at y ${g.map((d) => f2(d.y)).join(' and ')}`);
check('notes a fifth apart sit nearer the line than notes a tritone apart',
  Math.abs(fifthsPlace(0) - fifthsPlace(7)) === 1 && Math.abs(fifthsPlace(0) - fifthsPlace(6)) === 6);

// ── 5. A slower ear ────────────────────────────────────────────────────────

console.log('\nThirty readings a second');
const r30 = analysePcm(pcm, SR, 30);
const settle30 = r30[r30.length - 1].pitchSettleS, settle60 = r60[r60.length - 1].pitchSettleS;
check('the reading says how long the median takes, and it follows the ear\'s rate',
  Math.abs(settle60 - 8 / 60) < 0.01 && Math.abs(settle30 - 8 / 30) < 0.02, `${f2(settle60)} s at 60, ${f2(settle30)} s at 30`);
const slow = walkOver(r30);
const slowRight = slow.drops.filter((d) => { const n = noteOf(d, notes); return n && Math.abs(d.pitch - n.m) <= TOL; }).length;
check('at thirty a second the drops are still on the notes',
  slow.drops.length > SCALE.length / 2 && slowRight >= slow.drops.length * 0.85, `${slowRight} of ${slow.drops.length}`);

// ── 6. Nothing to hear, and the plate's edges ──────────────────────────────

console.log('\nSilence, and the lines');
const quiet = walkOver(analysePcm(new Float32Array(SR * 3), SR, 60));
const none = new MelodyWalk();
check('silence lays nothing', quiet.drops.length === 0);
const qr = analysePcm(new Float32Array(SR * 3), SR, 60);
check('and the melody\'s pitch reads nothing in silence, not the floor of its search (the review of #537)',
  qr.every((r) => r.pitchFine === 0), `${qr.filter((r) => r.pitchFine !== 0).length} of ${qr.length} readings`);
check('no reading lays nothing, and forgets an armed note', none.update(null).length === 0);
check('every drop is on the plate', drops.every((d) => d.x >= 0 && d.x <= 1 && d.y >= 0 && d.y <= 1 && d.strength >= 0 && d.strength <= 1));
const onPlate = (l) => [l.x0, l.y0, l.x1, l.y1].every((v) => v >= 0.05 && v <= 0.95) && l.spread >= 0 && l.spread <= 0.5;
check('every line is on the plate', onPlate(DEFAULT_MELODY_LINE) && Object.values(MELODY_LINES).every(onPlate));
const ids = new Set(PRESETS.map((p) => p.id));
check('the named looks are real looks and have their own line',
  ['aurora-borealis', 'oil-and-water'].every((id) => ids.has(id) && melodyLine(id) === MELODY_LINES[id]) && melodyLine('classic') === DEFAULT_MELODY_LINE);
const walkers = PRESETS.filter((p) => (p.settings.melodyWalk ?? 0) > 0).map((p) => p.id);
check('Melody Walk is set on Aurora Borealis and Oil & Water and on no other look yet',
  walkers.length === 2 && walkers.includes('aurora-borealis') && walkers.includes('oil-and-water'), walkers.join(', '));

// ── 7. The plate lays them ─────────────────────────────────────────────────

console.log('\nThe plate');
/*
  The walk's drops are laid by the visualizer, which a node run cannot drive
  (the app's loop needs a GPU the cloud lacks, and at software speed its steps
  are a twentieth of the Mac's). So the wiring is read from the source, as
  `npm run panel` reads the tools': the walk hears every reading, queues only
  while the dial is up, lays on the plate the music plays, with the dye under
  the look's fill and the dial's gain on the drop, and is forgotten on a render.
*/
// The loop wherever it lives, the component and src/engine/ (scripts/frameloop-source.mjs, PLAN 50c).
const vis = frameLoopSource();
// The drop's code ends where the next helper, doseArea, begins: since PLAN 50d-5d both are in src/engine/palette.ts,
// whose comments the loop's source leaves out, so the end is the next declaration, not the comment above it.
const layAt = vis.indexOf('const layMelodyDrop'), layEnd = vis.indexOf('const doseArea', layAt);
// Both markers, in order, or the slice is not the drop's code: an end not found
// would slice to the end of the whole loop and let its patterns match anywhere.
if (layAt < 0 || layEnd <= layAt) throw new Error(`melody: layMelodyDrop's markers not found in order (${layAt}, ${layEnd})`);
const lay = vis.slice(layAt, layEnd);
check('the walk hears every reading and queues only while Melody Walk is up',
  /melodyWalkRef\.current\.update\(heard, melodyLineRef\.current\)/.test(vis) && /\(currentSettings\.melodyWalk \?\? 0\) > 0/.test(vis));
check('a drop is laid on the active plate as a dropper drop, its dye held under the look\'s fill and sized by the dial and the note',
  /fluid\.autoInject\('drop'/.test(lay) && /room > 0\.001/.test(lay) && /gain \* \(0\.3 \+ 0\.7 \* d\.strength/.test(lay) && /activeLayerRef\.current, d, melodyLineRef\.current, gain, room/.test(vis));
check('the line\'s own liquid, or the look\'s draw, is poured where it lands',
  /pourLiquid\(fluid, line\.liquid/.test(lay) && /doseLiquid\(fluid, liquidsOf\(layer\)/.test(lay));
check('a render starts the walk afresh, and a look takes its own line', /melodyWalkRef\.current\.reset\(\)/.test(vis) && (vis.match(/melodyLineRef\.current = melodyLine\(presetId\)/g) ?? []).length === 2);
check('Melody Walk is 0 by default, so no look but the two written for it changes', DEFAULT_SETTINGS.melodyWalk === 0);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
