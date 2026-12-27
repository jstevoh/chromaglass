#!/usr/bin/env node
/**
 * Tide Pool: washes that stay apart, dry with their own pigment, and are not
 * stirred to brown (`npm run tidepool`, node, a few seconds).
 *
 * What was asked for (the owner, 2026-12-26): a look with the colours and the
 * marine forms of watercolour. What went wrong on the way, and what each line
 * holds:
 *
 *  1. Bodies on one plate keep a gap, and the two plates' bodies do overlap:
 *     the overlap is where one wash filters another, and it is only ever
 *     through the glass. Two bodies laid touching become one within seconds.
 *  2. An opening is several patterns, not one, and two seeds are two pools.
 *  3. The dark dried edge is pigment moved, not pigment added (dryEdge): over
 *     each real body the rim's gain is the inside's loss. The first version
 *     of the edge did not add up: a body held up to 29.5% more or less dye than was laid.
 *  4. The dish keeps paper: bare white between the front bodies, as a
 *     watercolour's lights are the paper and not a paint.
 *  5. The music's hands pour no dye, stir nothing and let no bubbles go. The
 *     cords every look is given did all three, and eight dyes stirred
 *     together are brown. The snare and the kick work on different plates.
 *  6. The kick and the snare each press a place of their own, and there is a
 *     body under it on every opening.
 *  Each has a control: the fault put back, which its line has to catch.
 */
import { tideBodies, within, dryEdge, layTide } from '../src/lib/tideLay.ts';
import { PRESETS } from '../src/presets.ts';
import { PRESET_AREAS, OWN_SEED_AREAS } from '../src/lib/plateAreas.ts';
import { SOLVER_OIL_LOOKS } from '../src/sim/solverLay.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const SEEDS = [7, 101, 2024, 90210, 555555];
const N = 256;
const pct = (v) => `${(100 * v).toFixed(1)}%`;

/** Which cells of an n x n plate each body covers: how many are in two bodies, and the share in any. */
const cover = (bodies) => {
  let twice = 0, any = 0, dish = 0; const at = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = (x + 0.5) / N, py = (y + 0.5) / N;
    if ((px - 0.5) ** 2 + (py - 0.5) ** 2 > 0.4 ** 2) continue;
    dish++;
    let k = 0;
    for (const b of bodies) if (Math.abs(px - b.x) < 0.4 && Math.abs(py - b.y) < 0.4 && within(b, px, py).in > 0) k++;
    if (k > 1) twice++;
    if (k) { any++; at[y * N + x] = 1; }
  }
  return { twice, any: any / dish, at, dish };
};

const pools = SEEDS.map((s) => { const d = dice(s); const front = tideBodies(d, 0); return { front, back: tideBodies(d, 1) }; });
const covers = pools.map((p) => ({ f: cover(p.front), b: cover(p.back) }));

const twice = covers.reduce((n, c) => n + c.f.twice + c.b.twice, 0);
const over = covers.map((c) => { let n = 0; for (let i = 0; i < N * N; i++) n += c.f.at[i] & c.b.at[i]; return n / c.f.dish; });
check('1. no body lies on another on its own plate, and bodies overlap through the glass', twice === 0 && Math.min(...over) > 0.1,
  `${twice} cells in two bodies over ${SEEDS.length} pools; ${over.map(pct).join(', ')} of the dish is one wash seen through another`);
{
  const p = pools[0].front, moved = [...p.slice(0, 1), { ...p[1], x: p[0].x + p[0].b * 0.8, y: p[0].y }, ...p.slice(2)];
  check('1c. control: a body moved onto its neighbour is seen', cover(moved).twice > 0, `${cover(moved).twice} cells`);
}

const kinds = pools.map((p) => new Set(p.front.map((b) => b.kind.pattern)).size);
const place = (p) => p.front.slice(0, 5).map((b) => `${b.x.toFixed(2)},${b.y.toFixed(2)}`).join(' ');
check('2. every opening has at least five patterns, and no two are the same pool', Math.min(...kinds) >= 5 && new Set(pools.map(place)).size === SEEDS.length,
  `${kinds.join(', ')} patterns; ${pools.map((p) => p.front.length).join(', ')} bodies in front`);

/** The dye a body holds after drying over what it held before, summed on a grid fine enough for the rim. */
const kept = (b, edge) => {
  const n = 2400, pad = Math.max(b.a, b.b) * 1.3, size = Math.sqrt(b.a * b.b);
  let wet = 0, dry = 0;
  for (let y = b.y - pad; y < b.y + pad; y += 1 / n) for (let x = b.x - pad; x < b.x + pad; x += 1 / n) {
    const p = within(b, x, y).in;
    if (p > 0) { wet++; dry += edge(p, size); }
  }
  return dry / wet - 1;
};
const firstEdge = (into, size) => 1 + 1.9 * Math.exp(-(((into - 0.0021) / 0.0021) ** 2)) - 0.3 * Math.exp(-into / Math.min(0.018, size * 0.3));
const some = pools.slice(0, 2).flatMap((p) => [...p.front.filter((_, i) => i % 4 === 0), ...p.back.filter((_, i) => i % 4 === 0)]);
const off = some.map((b) => kept(b, dryEdge)), was = some.map((b) => kept(b, firstEdge));
const most = (v) => Math.max(...v.map(Math.abs));
const rim = dryEdge(0.0021, 0.08), inner = dryEdge(0.009, 0.08);
check('3. a dried edge is the body\'s own pigment moved: the dye laid is the dye there', most(off) < 0.03 && rim > 2 * inner,
  `within ${pct(most(off))} over ${some.length} bodies; the rim is ${(rim / inner).toFixed(1)} times the band inside it`);
check('3c. control: the first edge, which made dye, is out', most(was) >= 0.03, `${pct(most(was))} at most`);

const paper = covers.map((c) => 1 - c.f.any);
check('4. the front plate keeps bare paper between its bodies', Math.min(...paper) > 0.3 && Math.max(...paper) < 0.75, paper.map(pct).join(', '));
{
  let out = 0, all = 0; const laid = [];
  const shape = layTide(dice(7), 0, N, (x, y, d) => { all += d; laid.push([x, y, d]); });
  for (const [x, y, d] of laid) if (shape((x + 0.5) / N, (y + 0.5) / N, N) <= 0) out += d;
  check('4b. and every grain of dye is laid inside a body', all > 0 && out === 0, `${out.toFixed(3)} of ${all.toFixed(0)} outside`);
}

const look = PRESETS.find((p) => p.id === 'tide-pool')?.settings ?? {}, cords = look.sceneMappings ?? [];
// A cord under a dial that stands at 0 lands nothing: Kick Bloom's pour stays on the desk for whoever turns it up.
const lands = (m, s) => !(m.masters ?? []).some((k) => s[k] === 0);
// The snare's stir is for the pale water behind (layer 1): the shapes are all in front, and a stir there would draw them into threads.
const muddy = (list, s) => list.filter((m) => lands(m, s)).filter((m) => !(m.setting === 'turbulenceScale' && m.layer === 1)).filter((m) => ['areaStir', 'areaHue', 'areaAir', 'turbulenceScale', 'automateRate'].includes(m.setting) || (m.setting === 'areaPour' && !m.liquid));
const layerOf = (f) => cords.find((m) => m.feature === f)?.layer;
check('5. the music pours no dye, stirs nothing in front and lets no bubbles go, and the drums work on two plates', cords.length > 0 && muddy(cords, look).length === 0 && layerOf('snareHit') === 0 && layerOf('kickHit') === 1,
  cords.map((m) => `${m.feature}>${m.setting}${lands(m, look) ? '' : ' (its dial at 0)'}`).join(', '));
check('5b. control: Kick Bloom turned up would pour and bubble, and is seen to', muddy(cords, { ...look, kickBloom: 0.5 }).length === 2);
check('5d. control: the same stir on the front plate is seen', muddy(cords.map((m) => ({ ...m, layer: 0 })), look).length === 1);
/*
  Where the drums land. A palm moves the liquid under it, and on this dish half
  of that is clear: with the bodies left to the dice, the middle of a drum's
  place was bare on more than half of the openings. The two places are also
  read apart, half the dish's radius being the least `npm run drumplaces` asks.
*/
const [kick, snare] = PRESET_AREAS['tide-pool'] ?? [];
const under = (bodies, a) => bodies.some((b) => within(b, a.x, a.y).in > 0.02);
const bare = (bodies) => { let n = 0; for (let s = 1; s <= 200; s++) { if (!under(bodies(dice(s), 1), kick) || !under(bodies(dice(s), 0), snare)) n++; } return n; };
const drumOf = (f) => cords.filter((m) => m.feature === f && m.setting === 'areaPress');
const gap = Math.hypot(kick.x - snare.x, kick.y - snare.y) / 0.5;
check('6. each drum presses a place of its own, with a body of its plate under it on every opening', bare(tideBodies) === 0 && gap >= 0.5 && drumOf('kickHit').every((m) => m.area === 0) && drumOf('snareHit').every((m) => m.area === 1), `${bare(tideBodies)} of 200 openings bare, ${gap.toFixed(2)} of the radius apart`);
const adrift = (float, plate) => tideBodies(float, plate).map((b, i) => (i ? b : { ...b, x: 1.2 }));
check('6b. control: without that body, openings are bare', bare(adrift) > 100, `${bare(adrift)} of 200`);
check("6c. the places' liquid is the one the lay pours, so no bottle is opened over it", [kick, snare].every((a) => a.liquid === 'oil') && OWN_SEED_AREAS.has('tide-pool') && SOLVER_OIL_LOOKS.has('tide-pool'));
const other = PRESETS.find((p) => p.id === 'chemical-garden');
check('5c. control: the cords another look is given are out', muddy(other.settings.sceneMappings ?? [], other.settings).length > 0, other.id + ': ' + muddy(other.settings.sceneMappings ?? [], other.settings).map((m) => `${m.feature}>${m.setting}`).join(', '));

console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
