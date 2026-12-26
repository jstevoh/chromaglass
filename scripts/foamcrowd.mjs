#!/usr/bin/env node
/**
 * Sticky Films and Film Popping: a crowd of drops packs itself, and its films
 * drain and pop one at a time.
 *
 *   npm run foamcrowd      (any adapter that computes: scripts/lab.mjs)
 *
 * Film Hold gave a splodascope's drops a push that keeps them apart, and
 * nothing else: they stood where they were poured and never came apart or
 * together (PLAN 47z-6, 47z-7). Real drops in a crowd cling, flatten against
 * each other, and lose the films between them now and then, each on its own.
 *
 * One plate, laid the same way every time: seven round drops in a hexagon with
 * GAP cells of water between them, on a dish a quarter the usual width at 96²,
 * so that a cell is as big as at the app's 384² and the forces are the ones the
 * app plays (at the usual 0.2 m the drops hardly move in the time a software
 * adapter can afford). Three arms, each in a browser of its own so they run
 * side by side:
 *
 *   rest    both dials at 0, the plate every look ships with
 *   stick   Sticky Films at 1, Film Popping 0
 *   pop     Film Popping at POP, Sticky Films 0
 *
 * A body is a 4-connected region of oil over a half, of SPECK cells or more. A
 * cell of a body's edge is FACING when another body lies within REACH cells of
 * it, and two bodies are in CONTACT when four of such cells face each other.
 * Seven drops packed as tight as they go have 24 contacts between them, counted
 * from both sides: 3.43 each.
 *
 * Asked:
 *
 *   1. the seven are laid on every arm, or nothing below measures a crowd
 *   2. 47z-6: with the films sticky the crowd packs, against the same crowd at
 *      0 at the same second: more contacts a drop, and thinner films
 *   3. and the drops flatten on each other. Moving closer raises 2's contacts by
 *      itself, so this reads how long a film stays as thin as its thinnest, and
 *      asks for more than the same seven leave as rigid round discs at that gap
 *   4. and none merged: a pull that only ran drops together would pass 2's
 *      contacts for a moment and is what failed the first time (47z-6's note)
 *   5. and it is made of the same oil: within 1 % of the rest arm's,
 *      read as a volume as filmhold reads it
 *   6. 47z-7: films pop, and not all of them: the pop arm ends with LEFT of its
 *      seven, the rest arm with all seven, so that it is the dial that ended them
 *   7. one at a time: no STEP of the clock takes more than BURST drops and no
 *      second more than BURST_SECOND
 *   8. and a drop that is gone ran into its neighbour: the pop arm keeps the rest
 *      arm's oil within 1 %, so a drop that faded away is not read as a pop
 *   9. the app hands the step its dials in the order the step takes them: they go
 *      by place there and by name here, and a swapped pair would typecheck
 *
 * Read on 2026-12-25 on a software adapter, five minutes with two other checks
 * beside it: at 2 s 1.86 contacts a drop at rest and 3.00 with the films sticky,
 * films 4.43 and 4.02 cells thin, flat for 10.8 and 12.6 cells where rigid discs
 * give 6.2, seven bodies in both. The pop arm lost its first drop at 1.75 s and
 * stood at 3 of 7 after 4 s, never more than one in a step or three in a second.
 * The oil's volume was 3149 in every reading.
 *
 * The control for 7 is the first version, which let the clock run where a film
 * meets its neighbours (`filmBorder` in `src/gpu/wgsl/fluid/filmPop.ts` taken
 * out): bodies by step 7 7 7 7 5 1 1, four gone in one step, because a pop's open
 * rim read as a thin film to the films beside it and ran through the crowd. The
 * control for 3 is `RIGID=1`, which prints the discs' reading at five gaps with
 * no browser.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const N = 96, DISH = 0.05, RADIUS = 11, GAP = 5, SPECK = 12, REACH = 5;
const POP = +(process.env.POP || 0.5), PACK_SECONDS = 2, SECONDS = +(process.env.SECONDS || 4), STEP = 0.25, BURST = 2, BURST_SECOND = 3;
// A pair is two drops whose films are this thin at most; a film's flat is where it is within FLAT of its thinnest.
const PAIR = 9, FLAT = 1, DRAWN = 0.25, FLATTENED = 1.4;
// How many of the seven may be left at the end of the pop arm: some films popped, and some stood.
const LEFT = [2, 5];
// The rest gap a volume is read over (filmhold's and oilkept's REST).
const REST = 0.03;
// Splodascope's own numbers, written out so that a change to that look is not read here as a change to the films.
const PLATE = {
  thinGap: 1, advection: 0.45, plateCurve: 0.45, depthDrag: 1.2, platePressure: 0.4, oilTension: 0.9, oilBodies: 1, diff: 0, filmHold: 1,
};
const ARMS = { rest: {}, stick: { filmStick: 1 }, pop: { filmPop: POP } };

/**
 * The films between the drops, from the outlines at half oil, found between
 * cells: how many pairs of drops share one, how thin it is and how long it
 * stays that thin. Two round drops of radius R leave a film that is within
 * FLAT of its thinnest for 2 sqrt(R FLAT) cells wherever they stand, so this
 * length grows only when a drop's face has flattened, not when it has moved.
 */
function films(oil, id, size) {
  const outline = size.map(() => []);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const q = x + y * N;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (x + dx >= N || y + dy >= N) continue;
      const r = q + dx + dy * N, a = oil[q], b = oil[r];
      if ((a >= 0.5) === (b >= 0.5)) continue;
      const t = (0.5 - a) / (b - a), body = a >= 0.5 ? id[q] : id[r];
      if (size[body] >= SPECK) outline[body].push([x + dx * t, y + dy * t]);
    }
  }
  let pairs = 0, gap = 0, flat = 0;
  for (let a = 0; a < outline.length; a++) for (let b = 0; b < outline.length; b++) {
    if (a === b || !outline[a].length || !outline[b].length) continue;
    const near = outline[a].map(([x, y]) => outline[b].reduce((m, [u, v]) => Math.min(m, Math.hypot(x - u, y - v)), Infinity));
    const least = Math.min(...near);
    if (least > PAIR) continue;
    const face = outline[a].filter((_, i) => near[i] <= least + FLAT);
    let long = 0;
    for (const [x, y] of face) for (const [u, v] of face) long = Math.max(long, Math.hypot(x - u, y - v));
    pairs++; gap += least; flat += long;
  }
  return { gap: gap / Math.max(1, pairs), flat: flat / Math.max(1, pairs) };
}

/** Where the seven are laid: a hexagon, `gap` cells of water between neighbours, off the grid by under half a cell. */
function centres(gap) {
  let seed = 7; const jitter = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 0.8;
  const pitch = 2 * RADIUS + gap, at = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    if (Math.abs(i + j) <= 1) at.push([N / 2 + pitch * (i + j / 2) + jitter(), N / 2 + pitch * j * 0.866 + jitter()]);
  }
  return at;
}

/** The control: the same seven as rigid round discs with `gap` between them, read by the same rules. */
function rigid(gap) {
  const at = centres(gap), oil = new Float32Array(N * N);
  for (let q = 0; q < N * N; q++) {
    const d = Math.min(...at.map(([x, y]) => Math.hypot(q % N + 0.5 - x, Math.floor(q / N) + 0.5 - y)));
    oil[q] = 0.5 - 0.5 * Math.tanh((d - RADIUS) / 1.5);
  }
  return crowd({ oil, volume: 0 });
}

/** Bodies, how much of their edges face another, and the contacts between them. */
function crowd({ oil, volume }) {
  const id = new Int32Array(N * N).fill(-1), size = [];
  for (let q = 0; q < N * N; q++) {
    if (id[q] >= 0 || oil[q] < 0.5) continue;
    const stack = [q]; id[q] = size.length; let s = 0;
    while (stack.length) {
      const v = stack.pop(), x = v % N; s++;
      for (const r of [x > 0 ? v - 1 : -1, x < N - 1 ? v + 1 : -1, v - N, v + N]) {
        if (r >= 0 && r < N * N && id[r] < 0 && oil[r] >= 0.5) { id[r] = size.length; stack.push(r); }
      }
    }
    size.push(s);
  }
  let edge = 0, facing = 0; const pairs = new Map();
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const q = x + y * N, b = id[q];
    if (b < 0 || size[b] < SPECK) continue;
    if (id[q - 1] >= 0 && id[q + 1] >= 0 && id[q - N] >= 0 && id[q + N] >= 0) continue;
    edge++;
    let near = Infinity, who = -1;
    for (let j = -REACH; j <= REACH; j++) for (let i = -REACH; i <= REACH; i++) {
      const X = x + i, Y = y + j, d = Math.hypot(i, j);
      if (X < 0 || Y < 0 || X >= N || Y >= N || d >= near) continue;
      const o = id[X + Y * N];
      if (o >= 0 && o !== b && size[o] >= SPECK) { near = d; who = o; }
    }
    if (near <= REACH + 0.2) { facing++; const k = `${b},${who}`; pairs.set(k, (pairs.get(k) ?? 0) + 1); }
  }
  const bodies = size.filter(s => s >= SPECK).length;
  return {
    bodies, facing: facing / Math.max(1, edge),
    contacts: [...pairs.values()].filter(n => n >= 4).length / Math.max(1, bodies),
    volume, ...films(oil, id, size),
  };
}

async function arm(name, dials, seconds) {
  const { page, close } = await openLab();
  try {
    await page.evaluate(async ({ N, DISH, RADIUS, at, over }) => {
      await lab.create(N, N, true, DISH);
      globalThis.over = over;
      for (const [x, y] of at) lab.solver().addMix(x / N, y / N, RADIUS / N, { oil: 1 });
      lab.flush(); await lab.step(1, over, true);
    }, { N, DISH, RADIUS, at: centres(GAP), over: { ...PLATE, ...dials } });
    const read = async () => crowd(await page.evaluate(async ({ N, REST }) => {
      const oil = (await lab.chemistry('mix')).data.filter((_, i) => i % 4 === 0), sq = await lab.squeeze(), bead = await lab.mixBead();
      if (!sq) throw new Error('foamcrowd: no squeeze to read the gap from');
      // The volume, as filmhold and oilkept read it: a press may change the area a drop covers.
      const cell = v => Math.min(sq.n - 1, Math.floor((v + 0.5) * sq.n / N));
      let volume = 0;
      oil.forEach((c, q) => { volume += c * sq.gap[cell(q % N) + cell(Math.floor(q / N)) * sq.n] / REST + (bead ? bead.oil[q] : 0); });
      return { oil, volume };
    }, { N, REST }));
    const at = [await read()];
    for (let t = STEP; t <= seconds + 1e-6; t += STEP) {
      await page.evaluate(n => lab.step(n, over), Math.round(60 * STEP));
      at.push(await read());
    }
    const line = k => `${at[k].bodies} bodies, ${at[k].contacts.toFixed(2)} contacts, facing ${at[k].facing.toFixed(3)}, films ${at[k].gap.toFixed(2)} thin and flat for ${at[k].flat.toFixed(1)}, volume ${at[k].volume.toFixed(0)}`;
    console.log(`  ${name.padEnd(6)} laid ${line(0)}\n         ${(seconds).toFixed(0)} s  ${line(at.length - 1)}   bodies by step: ${at.map(a => a.bodies).join(' ')}`);
    return at;
  } finally { await close(); }
}

let failed = 0, asked = 0;
const check = (name, ok, detail) => { asked++; if (!ok) failed++; console.log(`${ok ? '  ok  ' : '  FAIL'} ${name}: ${detail}`); };

if (process.env.RIGID) { for (const g of [5, 4.5, 4, 3.5, 3]) { const c = rigid(g); console.log(g, c.bodies, c.contacts.toFixed(2), c.facing.toFixed(3), c.gap.toFixed(2), c.flat.toFixed(1)); } process.exit(0); }
const only = process.env.ARM; // one arm by itself, for tuning
if (only) { await arm(only, ARMS[only], SECONDS); process.exit(0); }
const [rest, stick, pop] = await Promise.all([
  arm('rest', ARMS.rest, SECONDS), arm('stick', ARMS.stick, PACK_SECONDS), arm('pop', ARMS.pop, SECONDS),
]);
const packed = Math.round(PACK_SECONDS / STEP), r = rest[packed], s = stick[packed];
const last = a => a[a.length - 1];

check('the crowd is laid on every arm', [rest, stick, pop].every(a => a[0].bodies === 7), [rest, stick, pop].map(a => a[0].bodies).join(', ') + ' bodies (want 7 each)');
const round = rigid(s.gap);
check('47z-6: sticky films pack the crowd', s.contacts >= 1.3 * r.contacts && s.gap <= r.gap - DRAWN,
  `${r.contacts.toFixed(2)} -> ${s.contacts.toFixed(2)} contacts a drop of 3.43 (want 1.3 times), films ${r.gap.toFixed(2)} -> ${s.gap.toFixed(2)} cells (want ${DRAWN} less), ${PACK_SECONDS} s`);
check('47z-6: and flatten the drops on each other', s.flat >= FLATTENED * round.flat && r.flat < s.flat,
  `a film is flat for ${s.flat.toFixed(1)} cells, ${r.flat.toFixed(1)} with the dial at 0, ${round.flat.toFixed(1)} between rigid round drops as close (want ${FLATTENED} times those)`);
check('47z-6: and no two merged', stick.every(a => a.bodies === 7), `fewest ${Math.min(...stick.map(a => a.bodies))} bodies of 7`);
check('47z-6: the same oil', Math.abs(s.volume / r.volume - 1) <= 0.01, `volume ${r.volume.toFixed(0)} -> ${s.volume.toFixed(0)} (${(100 * (s.volume / r.volume - 1)).toFixed(2)}%, want within 1%)`);
const end = last(pop), lost = n => Math.max(...pop.map((a, i) => pop[Math.max(0, i - n)].bodies - a.bodies));
check('47z-7: films pop, and only with the dial', end.bodies >= LEFT[0] && end.bodies <= LEFT[1] && rest.every(a => a.bodies === 7),
  `${end.bodies} bodies left of 7 after ${SECONDS} s (want ${LEFT.join(' to ')}), ${last(rest).bodies} with the dial at 0`);
check('47z-7: one at a time', end.bodies < 7 && lost(1) <= BURST && lost(1 / STEP) <= BURST_SECOND,
  `at most ${lost(1)} drops lost in ${STEP} s and ${lost(1 / STEP)} in a second (want ${BURST} and ${BURST_SECOND} or fewer)`);
check('47z-7: the drops ran together, none was lost', Math.abs(end.volume / last(rest).volume - 1) <= 0.01,
  `volume ${last(rest).volume.toFixed(0)} -> ${end.volume.toFixed(0)} (${(100 * (end.volume / last(rest).volume - 1)).toFixed(2)}%, want within 1%)`);
// The step takes the dials by name; the app passes them by place, and a swapped pair would typecheck.
const names = (file, from, item) => readFileSync(new URL(file, import.meta.url), 'utf8').match(from)?.[1].match(item) ?? [];
const takes = names('../src/sim/oilFilms.ts', /export function oilFilms\(([^)]*)\)/, /\w+(?=: number)/g);
const gives = names('../src/sim/fluidSimulation.ts', /\boilFilms\(p, ([^)]*)\)/, /(?<=settings\.)\w+/g);
check('the app hands the step each dial in its own place', takes.includes('filmStick') && takes.includes('filmPop') && takes.join() === gives.join(),
  `takes ${takes.join(', ')}; given ${gives.join(', ')}`);
console.log(`\n${asked - failed}/${asked}`);
process.exit(failed ? 1 : 0);
