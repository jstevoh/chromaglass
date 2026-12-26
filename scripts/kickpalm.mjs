#!/usr/bin/env node
/**
 * The palm on the kick comes down as a palm does (PLAN 59-57k;
 * `npm run kickpalm`, node only, about a second).
 *
 * What was seen: on film, Lava Pop's picture jumped one frame after every
 * kick. The median change between frames over 31 kicks ran 2.48, 3.35, 6.15,
 * 3.79, 3.18 percent, so the frame the kick landed on changed about 1.8 times
 * as much as its neighbours, at every seat (docs/plan/log/2026-12/
 * 26-closest-viewers-verdict.md). With the kick's press cord pulled the jump
 * was gone (2.82 to 0.45), and with the pours pulled instead it stayed.
 *
 * Why: the cord's gate opened in 0.02 s, which is 83% of the stroke inside
 * one sixtieth of a second. What a press cord lays is a push, and the gap
 * closes under it as Stefan's squeeze film does, 1/h^2 = 1/h0^2 + 6P/h0^3,
 * so a push that rises evenly is a palm of steady force, and the liquid it
 * drives out of the rim runs at the gap's closing rate over the gap, which
 * is half the rate of ln(1/h^2). Nearly the whole stroke in one frame is
 * nearly the whole flow in one frame, and the next frame has almost none:
 * a jump, not a movement. The eye needs the travel shared between frames to
 * read it as one.
 *
 * So this plays every built-in look's gated palms through the real parts: a
 * drum onset into the hit source (lib/hitSource.ts), the look's own cord on
 * the real hands (lib/areaCords.ts), and the glass's real bass hands
 * (sim/pressLay.ts) with a bowl that writes down each push they lay. It
 * holds that no frame carries more than half of a stroke, neither of the
 * push nor of the flow it drives, that the palm is still all the way down
 * within a twentieth of a second (a palm that is late is off the beat), and
 * that the looks this is about are among the ones played. Each cord is
 * played again with the old 0.02 s stroke as the control: if that ever
 * passes the bar, the bar is measuring nothing.
 *
 * It does not see the picture. How much of the plate moves on a kick is the
 * film's to say (PLAN 59-57k).
 */
import { AreaHands, plateArea } from '../src/lib/areaCords.ts';
import { cordReading } from '../src/lib/sceneMap.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { setMasters } from '../src/lib/musicCords.ts';
import { BassPresses } from '../src/sim/pressLay.ts';
import { PRESETS } from '../src/presets.ts';
import { PRESET_AREAS } from '../src/lib/plateAreas.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

const HZ = 60, REST = 0.03;
/** The most of one stroke a single frame may carry: a stroke seen in one frame is a jump, and a half needs a second frame at least as long. */
const MOST = 0.5;
/** The palm is down by now, so it is still on the kick: `npm run musiccords` holds the attack to the same. */
const DOWN_BY = 0.05;
/** The stroke that jumped, for the control. */
const OLD_ATTACK = 0.02;
const EVERY = 45, HITS = 4;
const SINK = { heat() {}, dye() {}, paddle() {}, liquid() {}, drop() {}, dose() {} };
const QUIET = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

/**
 * One cord alone, the drums struck together `HITS` times at `strength`.
 * Returns the worst frame's share of any stroke's push and of its flow, the
 * longest any stroke took to come down, the deepest push, and how many
 * strokes there were. A stroke is one spot's push from the hit to its peak.
 */
function strokes(cord, look, strength) {
  const hands = new AreaHands(), ear = new HitSource(), glass = new BassPresses(), plate = plateArea(5);
  const masters = setMasters({}, { audioImpact: look.settings.audioImpact || 0.45, kickBloom: 1 }, { passage: 1 });
  const areas = PRESET_AREAS[look.id] ?? null;
  const down = new Map();
  const out = { push: 0, flow: 0, seconds: 0, deepest: 0, count: 0 };
  let onset = null, frames = [];
  const read = () => {
    // Each spot the palm went down on since the hit, frame by frame.
    for (const spot of new Set(frames.flatMap(f => [...f.keys()]))) {
      const p = frames.map(f => f.get(spot) ?? 0);
      const top = Math.max(...p);
      if (!(top > 0)) continue;
      const peak = p.findIndex(v => v >= top - 1e-9);
      const film = p.map(v => Math.log(1 / REST ** 2 + (6 * v) / REST ** 3));
      const rest = Math.log(1 / REST ** 2), all = film[peak] - rest;
      for (let i = 0; i <= peak; i++) {
        out.push = Math.max(out.push, (p[i] - (i ? p[i - 1] : 0)) / top);
        out.flow = Math.max(out.flow, (film[i] - (i ? film[i - 1] : rest)) / all);
      }
      out.seconds = Math.max(out.seconds, (peak + 1) / HZ);
      out.deepest = Math.max(out.deepest, top);
      out.count++;
    }
    frames = [];
  };
  for (let step = 0; step < EVERY * (HITS + 1); step++) {
    const time = 10 + step / HZ;
    if (step % EVERY === 0 && step > 0) {
      read();
      if (step <= EVERY * HITS) onset = { at: time, last: strength, strength };
    }
    ear.update({ ...QUIET, onsets: { kick: onset ?? { at: null }, snare: onset ?? { at: null }, hats: { at: null } } }, time);
    const ctx = { sound: QUIET, shape: null, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    hands.step([cord], areas, (m, band) => cordReading(ctx, m, 0, band), 1 / HZ, plate, masters);
    hands.lay(SINK, 192, 1 / HZ, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, dice: () => 0.5, plate });
    glass.follow(192, hands.presses, 1, true, () => {}, (x, y, r, amount) => {
      const spot = `${x},${y},${r}`;
      down.set(spot, (down.get(spot) ?? 0) + amount);
    });
    if (step >= EVERY) frames.push(new Map(down));
  }
  read();
  return out;
}

const pct = (x) => `${(100 * x).toFixed(0)}%`;
const ms = (x) => `${(1000 * x).toFixed(0)} ms`;
const palms = PRESETS.flatMap(look => (look.settings.sceneMappings ?? [])
  .filter(m => m.setting === 'areaPress' && m.mode === 'gate' && m.enabled !== false)
  .map(cord => ({ look, cord })));
const HARD = 1, SOFT = 0.6;
let worst = { share: 0 }, late = 0, silent = [], easy = [], played = new Set();
for (const { look, cord } of palms) {
  const runs = [HARD, SOFT].map(s => strokes(cord, look, s));
  const old = strokes({ ...cord, attack: OLD_ATTACK }, look, HARD);
  const name = `${look.id} on ${cord.feature}`;
  if (runs[0].count < HITS || !(runs[0].deepest > 0)) silent.push(name); else played.add(look.id);
  if (!(old.push > MOST && old.flow > MOST)) easy.push(`${name} ${pct(old.push)}`);
  for (const r of runs) {
    late = Math.max(late, r.seconds);
    const share = Math.max(r.push, r.flow);
    if (share > worst.share) worst = { share, name, ...r };
  }
  console.log(`     ${name}: largest frame ${pct(runs[0].push)} of the push, ${pct(runs[0].flow)} of the flow, down in ${ms(runs[0].seconds)} (at ${OLD_ATTACK} s: ${pct(old.push)}, ${pct(old.flow)})`);
}

// Lava Pop's id is 'classic', from before it had its name.
const WANT = ['classic', 'galaxy', 'stardust-collapse', 'saffron-lace'];
check('every gated palm in the built-in looks goes down on its drum, the looks this is about among them',
  silent.length === 0 && WANT.every(id => played.has(id)),
  `${palms.length} palms on ${played.size} looks${silent.length ? `; silent: ${silent.join(', ')}` : ''}${WANT.every(id => played.has(id)) ? '' : `; missing: ${WANT.filter(id => !played.has(id)).join(', ')}`}`);
check(`no frame carries more than ${pct(MOST)} of a palm's stroke, neither the push nor the flow it drives`,
  palms.length > 0 && worst.share <= MOST,
  `worst ${worst.name}: ${pct(worst.push ?? 0)} of the push, ${pct(worst.flow ?? 0)} of the flow in one frame`);
check(`the palm is all the way down within ${ms(DOWN_BY)} of the drum`, late > 0 && late <= DOWN_BY + 1e-6, `the slowest took ${ms(late)}`);
check(`the old ${OLD_ATTACK} s stroke fails that bar on every one of them (the control)`, palms.length > 0 && easy.length === 0, easy.join(', ') || `${palms.length} of ${palms.length} over`);

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
