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
 *      0: more contacts a drop, and more of each drop's edge flattened on another
 *   3. and none merged: a pull that only ran drops together would pass 2's
 *      contacts for a moment and is what failed the first time (47z-6's note)
 *   4. and it is made of the same oil: within 1 % of the rest arm's,
 *      read as a volume as filmhold reads it
 *   5. 47z-7: films pop: the pop arm ends with fewer bodies, the rest arm with all
 *      seven, so that it is the dial that ended them
 *   6. one at a time: no STEP of the clock takes more than BURST drops. The first
 *      version failed this, seven bodies to one inside a second: a pop's open rim
 *      read as a thin film to the films beside it and ran through the crowd
 *
 * Read on 2026-12-25 on a software adapter, three minutes: at 2 s 1.86 contacts a
 * drop at rest and 3.00 with the films sticky, 0.234 and 0.428 of the edges
 * facing, seven bodies in both; the pop arm lost its first drop at 1.75 s and
 * stood at 3 of 7 after 4 s, never more than one in a step. The oil's volume was
 * 3149 in every reading.
 */
import { openLab } from './lab.mjs';

const N = 96, DISH = 0.05, RADIUS = 11, GAP = 5, SPECK = 12, REACH = 5;
const POP = +(process.env.POP || 0.5), PACK_SECONDS = 2, SECONDS = +(process.env.SECONDS || 4), STEP = 0.25, BURST = 2;
// The rest gap a volume is read over (filmhold's and oilkept's REST).
const REST = 0.03;
const ARMS = { rest: {}, stick: { filmStick: 1 }, pop: { filmPop: POP } };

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
    volume,
  };
}

async function arm(name, dials, seconds) {
  const { page, close } = await openLab();
  try {
    await page.evaluate(async ({ N, DISH, RADIUS, GAP, dials }) => {
      await lab.create(N, N, true, DISH);
      const { settings: s } = lab.look('splodascope');
      globalThis.over = {
        thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
        oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate, filmHold: s.filmHold, ...dials,
      };
      // Centres jittered by under half a cell, so that no film is laid exactly along the grid.
      let seed = 7; const jitter = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 0.8 / N;
      const pitch = (2 * RADIUS + GAP) / N;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if (Math.abs(i + j) > 1) continue;
        lab.solver().addMix(0.5 + pitch * (i + j / 2) + jitter(), 0.5 + pitch * j * 0.866 + jitter(), RADIUS / N, { oil: 1 });
      }
      lab.flush(); await lab.step(1, over, true);
    }, { N, DISH, RADIUS, GAP, dials });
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
    const line = k => `${at[k].bodies} bodies, ${at[k].contacts.toFixed(2)} contacts, facing ${at[k].facing.toFixed(3)}, volume ${at[k].volume.toFixed(0)}`;
    console.log(`  ${name.padEnd(6)} laid ${line(0)}\n         ${(seconds).toFixed(0)} s  ${line(at.length - 1)}   bodies by step: ${at.map(a => a.bodies).join(' ')}`);
    return at;
  } finally { await close(); }
}

let failed = 0, asked = 0;
const check = (name, ok, detail) => { asked++; if (!ok) failed++; console.log(`${ok ? '  ok  ' : '  FAIL'} ${name}: ${detail}`); };

const only = process.env.ARM; // one arm by itself, for tuning
if (only) { await arm(only, ARMS[only], SECONDS); process.exit(0); }
const [rest, stick, pop] = await Promise.all([
  arm('rest', ARMS.rest, SECONDS), arm('stick', ARMS.stick, PACK_SECONDS), arm('pop', ARMS.pop, SECONDS),
]);
const packed = Math.round(PACK_SECONDS / STEP), r = rest[packed], s = stick[packed];
const last = a => a[a.length - 1];

check('the crowd is laid on every arm', [rest, stick, pop].every(a => a[0].bodies === 7), [rest, stick, pop].map(a => a[0].bodies).join(', ') + ' bodies (want 7 each)');
check('47z-6: sticky films pack the crowd', s.contacts >= 1.3 * r.contacts && s.facing >= 1.5 * r.facing,
  `${r.contacts.toFixed(2)} -> ${s.contacts.toFixed(2)} contacts a drop of 3.43 (want 1.3 times), ${r.facing.toFixed(3)} -> ${s.facing.toFixed(3)} of the edges facing (want 1.5 times), ${PACK_SECONDS} s`);
check('47z-6: and no two merged', stick.every(a => a.bodies === 7), `fewest ${Math.min(...stick.map(a => a.bodies))} bodies of 7`);
check('47z-6: the same oil', Math.abs(s.volume / r.volume - 1) <= 0.01, `volume ${r.volume.toFixed(0)} -> ${s.volume.toFixed(0)} (${(100 * (s.volume / r.volume - 1)).toFixed(2)}%, want within 1%)`);
check('47z-7: films pop, and only with the dial', last(pop).bodies < 7 && rest.every(a => a.bodies === 7), `${last(pop).bodies} bodies left of 7 after ${SECONDS} s, ${last(rest).bodies} with the dial at 0`);
const burst = Math.max(...pop.slice(1).map((a, i) => pop[i].bodies - a.bodies));
check('47z-7: one at a time', last(pop).bodies < 7 && burst <= BURST, `at most ${burst} drops lost in ${STEP} s (want ${BURST} or fewer)`);
console.log(`\n${asked - failed}/${asked}`);
process.exit(failed ? 1 : 0);
