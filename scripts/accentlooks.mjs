#!/usr/bin/env node
/**
 * Do the looks land on the song's important beats?
 *
 *   npm run accentlooks
 *
 * PLAN 57-34. The ear knows where a song's weight falls and where the band
 * answers it (`npm run barweight` holds that), and until this item no look but
 * one did anything with it. `src/presetsAccent.ts` gives fourteen looks Accent
 * the One, each its own amount, and three a second hand on the off-beat. This
 * plays the four whose palm is a cord and those three a one-drop, a waltz and
 * a rock song through the app's own parts (the analyser's readings, `BarGrid`,
 * `HitSource`, `setMasters`, `AreaHands`), and reads the hands. The rest press
 * by Beat Squeeze, which `npm run downbeat` weighs; it also holds that the
 * frame loop joins these parts as this does. It asks, after twenty seconds:
 *
 *   - every look with the accent has a press on the kick for it to weigh, a
 *     palm that is a cord or Beat Squeeze, and the amounts differ;
 *   - on the looks whose palm is a cord, the palm presses each kick on the weight
 *     that the ear heard hard enough to open the palm's gate (HEARD_HARD of
 *     them: reggae's bass covers its drum, and three in fifteen of a one-drop's
 *     are heard too soft, which is the kick ear's to mend and is written down
 *     in the plan), each press is the even one times the weight of the beat it
 *     fell on, within 2 %, and every other beat's is at least a fifth
 *     shallower than it, and than it was itself: so a rock song's three gives way to its one, and a one-drop's
 *     bass notes to its three;
 *   - with the setting at 0 every press is what it is with no bar to read, to
 *     the last bit, and Classic's on a rock song's one is the depth it was
 *     before there was a setting (EVEN_PRESS). On the rock song that run is also the
 *     control: its other beats are pressed as deep as its one, so the line
 *     above is not the drummer's own dynamics;
 *   - the second hand comes down once for each off-beat, on the style's
 *     answer and not on its weight, and it works inside its own area, which is
 *     a different one from every hand of the kick's that lays or presses.
 *     There are nearly as many off-beats as the song has answers;
 *   - it pours nothing: the needle Milk Marbling had first is dipped in dye,
 *     and its hundred strokes a minute to a waltz were a navy and green heap by
 *     the half minute of the film;
 *   - it drags nothing solid through the dish: the paddle that Milk Marbling had
 *     next, and Moire Garden from the first, turned back on each hit along one
 *     short arc and bit a straight-sided notch out of the orange;
 *   - a sixteen by nine picture shows it, or for the most of a turn on a look
 *     whose dish turns.
 *
 * What it cannot see is whether any of it looks good. That is a film.
 */
import { analysePcm } from '../src/lib/audioFeatures.ts';
import { AreaHands, isHandCord, plateArea } from '../src/lib/areaCords.ts';
import { accentGain, BarGrid } from '../src/lib/barGrid.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { setMasters } from '../src/lib/musicCords.ts';
import { PRESET_AREAS } from '../src/lib/plateAreas.ts';
import { PLATE_SPAN } from '../src/lib/pointerPlate.ts';
import { cordReading } from '../src/lib/sceneMap.ts';
import { PRESETS } from '../src/presets.ts';
import { LOOK_ACCENTS, LOOK_ANSWERS } from '../src/presetsAccent.ts';
import { SR } from './arrangement.mjs';
import { playStyle } from './rhythmstyles.mjs';

const FROM = 20, L = 256, HZ = 60, SONGS = ['one-drop', 'waltz', 'rock'];
/** A press is still coming up for this long after its kick, seconds; an answer is begun by LATE after its half beat. */
const PRESSED_BY = 0.15, LATE = 0.14, SOON = 0.03;
/** Least share of the kicks on the weight that open the palm's gate. */
const HEARD_HARD = 0.75;
/** Least share of the song's answers that the ear tells of, once it has heard twenty seconds. */
const TOLD = 0.85;
/** How deep Classic's palm goes on a rock song's one with no accent, in thousandths: what it was before PLAN 57-34. */
const EVEN_PRESS = 4.0;

/** What a cord asks of the sound besides the hits: that there is some. */
const HEARD = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

let passed = 0, failed = 0;
const check = (name, ok, detail) => {
  if (ok) passed++; else failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};
const f = (x) => x.toFixed(1), list = (xs) => (xs.length ? xs.join(', ') : 'none');
const byId = new Map(PRESETS.map((p) => [p.id, p]));
const cordsOf = (p) => (p.settings.sceneMappings ?? []).filter((m) => m.enabled !== false && m.depth);
const isPalm = (m) => m.setting === 'areaPress' && m.feature === 'kickHit' && m.source === 'hits';

// ── Which looks ─────────────────────────────────────────────────────
const accented = PRESETS.filter((p) => p.settings.beatAccent > 0), amounts = accented.map((p) => p.settings.beatAccent);
const missing = [...Object.keys(LOOK_ACCENTS), ...Object.keys(LOOK_ANSWERS)].filter((id) => !byId.has(id));
check('every look named is a look', missing.length === 0, missing.length ? list(missing) : `${accented.length} of ${PRESETS.length} looks have the accent`);
const idle = accented.filter((p) => !(p.settings.beatSqueeze > 0) && !cordsOf(p).some(isPalm)).map((p) => p.id);
check('each has a press on the kick for it to weigh', idle.length === 0, idle.length ? `none on ${list(idle)}` : `${accented.filter((p) => cordsOf(p).some(isPalm)).length} have a palm that is a cord, the rest Beat Squeeze`);
check('they are not all alike, and most looks are still even', new Set(amounts).size >= 6 && Math.max(...amounts) - Math.min(...amounts) >= 0.4 && accented.length < PRESETS.length / 2,
  `${new Set(amounts).size} amounts from ${Math.min(...amounts)} to ${Math.max(...amounts)}`);

// By name, so a look that loses its accent or its palm is seen.
const WANT = ['classic', 'pop-mandala', 'moire-star', 'moire-waves'];
check('the four with a palm on a cord are among them', WANT.every((id) => accented.some((p) => p.id === id && cordsOf(p).some(isPalm))), accented.filter((p) => cordsOf(p).some(isPalm)).map((p) => p.id).join(', '));

// ── The looks played ────────────────────────────────────────────────
const palms = accented.filter((p) => cordsOf(p).some(isPalm)), plate = plateArea(5);
/** One look's cords (or one of them) through its own hands, its masters read as the render loop reads them. */
function player(look, cords, { settings = look.settings, plain = false } = {}) {
  const hands = new AreaHands(), masters = {}, areas = PRESET_AREAS[look.id] ?? null, touched = [], poured = { n: 0 }, dragged = { n: 0 };
  let any = false;
  const touch = (x, y) => { any = true; touched.push([(x + 0.5) / L, (y + 0.5) / L]); };
  const pour = (x, y) => { poured.n++; touch(x, y); };
  const drag = (x, y) => { dragged.n++; touch(x, y); };
  const sink = { heat: touch, dye: pour, drop: pour, liquid: pour, paddle: drag, stone() {}, blow() {} };
  return {
    look, touched, poured, dragged,
    step(ear) {
      setMasters(masters, { ...settings, audioImpact: settings.audioImpact || 0.45 }, { passage: 1 }, plain ? undefined : ear);
      const ctx = { sound: HEARD, shape: null, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
      hands.step(cords, areas, (m, band) => cordReading(ctx, m, 0, band), 1 / HZ, plate, masters);
      any = false;
      hands.lay(sink, L, 1 / HZ, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, plate, dice: () => 0.5 });
      let depth = 0;
      for (const p of hands.presses) { if (p.depth > 0) touch(p.x, p.y); depth = Math.max(depth, p.depth); }
      // A gate's opening is a hand coming down: a needle's second stroke can begin before its first has lifted.
      const downs = hands.entries.reduce((n, e) => n + e.gate.fires, 0);
      return { depth, any, downs };
    },
  };
}

/** One song, every look at once: the readings are the analyser's own and are not kept. */
function play(name) {
  const { pcm, truth } = playStyle(name, { bars: name === 'waltz' ? 40 : 22 });
  const grid = new BarGrid(), ear = new HitSource();
  const slots = truth.beats.slice(0, -1).flatMap((t, i) => [
    { t, slot: 2 * truth.beatInBar[i] },
    { t: t + truth.style.swing * (truth.beats[i + 1] - t), slot: 2 * truth.beatInBar[i] + 1 },
  ]);
  const slotAt = (t) => slots.find((s) => t >= s.t - SOON && t <= s.t + LATE)?.slot ?? -1;
  const presses = palms.map((look) => {
    const cords = cordsOf(look).filter(isPalm), even = { ...look.settings, beatAccent: 0 };
    return { look, as: player(look, cords), at0: player(look, cords, { settings: even }), was: player(look, cords, { settings: even, plain: true }), kicks: [], same: true };
  });
  const answers = Object.keys(LOOK_ANSWERS).map((id) => {
    const look = byId.get(id), cords = cordsOf(look);
    return {
      look, hand: player(look, cords.filter((m) => m.feature === 'offbeatHit')), kick: player(look, cords.filter((m) => m.feature === 'kickHit' && isHandCord(m) && m.setting !== 'areaAir')),
      begun: [], downs: 0,
    };
  });
  let kickAt = null, offAt = null, offs = 0;
  for (const reading of analysePcm(pcm, SR, HZ)) {
    const now = reading.time;
    grid.update(reading, now);
    ear.update(reading, now, grid);
    const beat = (reading.beat ?? reading.onsets?.kick)?.at ?? null, on = now >= FROM && now < slots[slots.length - 1].t;
    if (beat !== null && beat !== kickAt) {
      kickAt = beat;
      if (on) for (const p of presses) p.kicks.push({ at: beat, slot: slotAt(beat), gain: accentGain(grid.weighAt(beat), p.look.settings.beatAccent), as: 0, at0: 0 });
    }
    if (grid.offbeat.at !== offAt) { offAt = grid.offbeat.at; if (on) offs++; }
    for (const p of presses) {
      const a = p.as.step(ear).depth, b = p.at0.step(ear).depth, c = p.was.step(ear).depth;
      if (b !== c) p.same = false;
      const k = p.kicks[p.kicks.length - 1];
      if (k && now - k.at <= PRESSED_BY) { k.as = Math.max(k.as, a); k.at0 = Math.max(k.at0, b); }
    }
    for (const h of answers) {
      if (now < FROM) h.hand.touched.length = h.kick.touched.length = h.hand.poured.n = h.hand.dragged.n = 0;
      const { any, downs } = h.hand.step(ear);
      h.kick.step(ear);
      if (downs > h.downs && any && on) h.begun.push(slotAt(now));
      h.downs = downs;
    }
  }
  const due = slots.slice(0, -1).filter((s) => s.t >= FROM && truth.style.answers.includes(s.slot)).length;
  return { name, style: truth.style, presses, answers, offs, due };
}

/** How far above and below the middle of the plate a sixteen by nine picture reaches (pointerPlate.ts). */
const WIDE_HALF = 9 / 16 / 2 / PLATE_SPAN;
/**
 * The share of the dish's turn in which that picture shows a place. A look
 * whose dish turns carries the hand round with it, so where the area lies on a
 * dish at rest says little: Velvet Underground's syrup is past the top edge
 * then, and on the film its finger was in the picture by the twelfth second and
 * for 48 strokes of 52. (Its long side reaches every place a hand works.)
 */
const shareOfTurn = ([x, y]) => { const far = Math.hypot(x - 0.5, y - 0.5); return far <= WIDE_HALF ? 1 : (2 / Math.PI) * Math.asin(WIDE_HALF / far); };

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
for (const song of SONGS.map(play)) {
  const { name, style } = song;
  console.log(`\n${name}`);
  check('the ear tells of nearly every answer in the song', song.due >= 10 && song.offs >= TOLD * song.due, `${song.offs} of ${song.due}`);
  for (const { look, kicks, same } of song.presses) {
    const pressed = kicks.filter((k) => k.at0 > 0), off = Math.max(...pressed.map((k) => Math.abs(k.as / k.at0 - k.gain) / k.gain));
    const landed = kicks.filter((k) => k.slot === style.heavy);
    const at = (slot, what) => mean(pressed.filter((k) => k.slot === slot).map((k) => k[what]));
    const places = [...new Set(pressed.map((k) => k.slot))].filter((s) => s >= 0 && pressed.filter((k) => k.slot === s).length > 3).sort((a, b) => a - b);
    const others = places.filter((s) => s !== style.heavy);
    check(`${look.id}: the palm presses by the beat's weight, deepest where the song lands`,
      landed.length >= 10 && landed.filter((k) => k.at0 > 0).length >= HEARD_HARD * landed.length && off < 0.02 && at(style.heavy, 'as') > 1.1 * at(style.heavy, 'at0') && others.every((s) => at(s, 'as') < 0.8 * at(style.heavy, 'as') && at(s, 'as') < 0.8 * at(s, 'at0')),
      `depth in thousandths: ${places.map((s) => `half beat ${s} ${f(1000 * at(s, 'at0'))} to ${f(1000 * at(s, 'as'))}`).join(', ')}; ${pressed.length} of ${kicks.length} kicks pressed, ${landed.filter((k) => k.at0 > 0).length} of the ${landed.length} on the weight, the worst ${(100 * off).toFixed(1)} % off its weight`);
    if (name === 'rock') check('  every beat was pressed as deep before (the control)', others.length > 0 && others.every((s) => at(s, 'at0') > 0.95 * at(style.heavy, 'at0')), others.map((s) => `half beat ${s} ${(100 * at(s, 'at0') / at(style.heavy, 'at0')).toFixed(0)} % of the one`).join(', '));
    if (name === 'rock' && look.id === 'classic') check('  at 0 it is as deep as it was before there was a setting', Math.abs(1000 * at(style.heavy, 'at0') / EVEN_PRESS - 1) < 0.05, `${(1000 * at(style.heavy, 'at0')).toFixed(2)} thousandths, for ${EVEN_PRESS.toFixed(1)}`);
    check('  and at 0 it is the press it is with no bar to read, to the last bit', same, same ? 'every step alike' : 'not so');
  }
  for (const { look, hand, kick, begun } of song.answers) {
    const cord = LOOK_ANSWERS[look.id], areas = PRESET_AREAS[look.id], area = areas[cord.area];
    const right = begun.filter((s) => style.answers.includes(s)).length;
    check(`${look.id}: the second hand comes down on the answer, once each`, begun.length >= 10 && right === begun.length && begun.length >= 0.9 * song.offs && begun.length <= song.offs, `${right} of ${begun.length} on half beat ${style.answers.join(' or ')}, for ${song.offs} off-beats`);
    const reach = Math.max(...hand.touched.map(([x, y]) => Math.hypot(x - area.x, y - area.y))) / area.r;
    const own = (at) => areas.reduce((b, a, i) => (Math.hypot(at[0] - a.x, at[1] - a.y) < Math.hypot(at[0] - areas[b].x, at[1] - areas[b].y) ? i : b), 0);
    const kicks = new Set(kick.touched.map(own));
    check('  in its own place, where the kick has no hand', hand.touched.length > 0 && reach <= 1.15 && kicks.size > 0 && !kicks.has(cord.area), `within ${reach.toFixed(2)} of its area's radius; the kick's in area ${[...kicks].join(' and ')}, this one's in ${cord.area}`);
    check('  and it pours nothing: twice a bar all night is a heap', hand.touched.length > 0 && hand.poured.n === 0, `${hand.poured.n} of ${hand.touched.length} touches laid dye or liquid`);
    check('  and drags nothing solid: the same short stroke all night is a notch', hand.touched.length > 0 && hand.dragged.n === 0, `${hand.dragged.n} of ${hand.touched.length} touches dragged a paddle or a needle`);
    const turns = look.settings.rotationSpeed > 0, seen = mean(hand.touched.map(turns ? shareOfTurn : ([, y]) => (Math.abs(y - 0.5) <= WIDE_HALF ? 1 : 0)));
    check('  where a wide picture shows it', hand.touched.length > 0 && seen >= (turns ? 0.5 : 0.9), `${(100 * seen).toFixed(0)} % of its touches inside a sixteen by nine picture${turns ? ', over a turn of the dish' : ''}`);
  }
}
console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed === 0 ? 0 : 1);
