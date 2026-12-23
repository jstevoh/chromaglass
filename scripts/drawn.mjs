/**
 * Drawn Light (PLAN 59-20): `npm run drawn`.
 *
 * Holds the shapes, lasers and tunnels (src/lib/drawn.ts, src/gpu/drawnPass.ts)
 * to what they promise. The first half is the list of pieces, in Node; the
 * second draws the six looks through the app's own post chain on software
 * WebGPU, over a flat picture in place of the liquid. Under a minute.
 *
 *  (a) Every figure, wide and upright, over a long clock and at the ends of
 *      every dial: every number finite, never more pieces than the buffer
 *      holds, never none. A settings object of nonsense is read as a figure.
 *  (b) Each part of the drums a look wires moves its figure, and the parts
 *      are different parts: what the kick moves most is not what the snare does.
 *  (c) A change of speed carries on from where the figure is. Control: a clock
 *      made as speed × time jumps.
 *  (d) The arrangements change: a second move on, the big shapes stand
 *      elsewhere and every tile has turned a quarter.
 *  (e) At 0 Drawn Light is not there: the frame is the same to the byte as one
 *      the pass was never asked for. Control: at 1 it is not.
 *  (f) The dimmer blacks the figure out, which a pass after the plate's own
 *      finish would not (gpu/drawnPass.ts). Control: at full it is lit.
 *  (g) The liquid is in the figure where the look says so: change the picture
 *      under it and Liquid Tiles, Liquid Tunnel and Star Gate change, over a
 *      good share of the frame. Control: Cut Paper and Laser Fans, which show
 *      none, do not change by a byte.
 *      And it is the liquid's picture, not its colour: bands laid in it are
 *      found running down the walls where the clock puts them and turned in the
 *      windows as the tiles are. Controls: still walls, upright windows.
 *  (h) The rings sit on the tunnel's walls: `bend` in the shader, the rings'
 *      own places and this file's sums from `bendX` and `bendY` agree better
 *      than with the bend 15% larger or smaller, left out or turned over.
 *  (i) Every look moves, and none strobes: with kick and snare by turns, five
 *      hits a second, and hats at eight, over a bright liquid, no more than a
 *      quarter of the frame flashes over three times in any second (WCAG
 *      2.3.1's general flash: a pair of opposing changes of a tenth in relative
 *      luminance, the darker under 0.8). Controls: a look whose light goes out
 *      on the kick and the snare, and a wall blinking at five a second.
 *  (j) A change of look, by the desk's fade and by a sequencer's glide, never
 *      shows a figure neither look has and swaps one for another only in the
 *      dark. Control: the kind switched at the middle, as other choices are.
 *
 * What it cannot see is whether the app calls any of this (engine/frame/draw.ts):
 * that needs the app on a real GPU (PLAN 59-20d).
 */
import { DRAWN_KINDS, DRAWN_MAX, DRAWN_FLOATS, DRAWN_UNIFORMS, DRAWN_DEFAULTS, P_DISC, P_HALF, fillDrawn, bendX, bendY } from '../src/lib/drawn.ts';
import { stageClocks, turnClocks } from '../src/lib/stageClocks.ts';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const list = new Float32Array(DRAWN_MAX * DRAWN_FLOATS), uni = new Float32Array(DRAWN_UNIFORMS);
const fill = (s, t, w = 1920, h = 1080) => { list.fill(NaN); const n = fillDrawn(list, uni, { ...DRAWN_DEFAULTS, drawnLight: 1, ...s }, t, w, h); return { n, list: list.slice(0, n * DRAWN_FLOATS), uni: uni.slice() }; };

// ── (a) ────────────────────────────────────────────────────────────────
{
  let bad = 0, most = 0, least = Infinity, tried = 0;
  const DIALS = Object.keys(DRAWN_DEFAULTS).filter(k => typeof DRAWN_DEFAULTS[k] === 'number' && k !== 'drawnLight');
  for (const { id } of DRAWN_KINDS) for (const [w, h] of [[1920, 1080], [390, 844]]) {
    const cases = [{}, ...DIALS.flatMap(k => [{ [k]: 0 }, { [k]: k === 'drawnHue' ? 360 : k === 'drawnSpeed' ? 4 : 1 }]), Object.fromEntries(DIALS.map(k => [k, 1])), Object.fromEntries(DIALS.map(k => [k, 0]))];
    for (const c of cases) for (const t of [0, 0.37, 7.7, 803.21, 39999.5]) {
      const f = fill({ ...c, drawnKind: id }, t, w, h);
      tried++; most = Math.max(most, f.n); least = Math.min(least, f.n);
      if (![...f.list].every(Number.isFinite) || ![...f.uni].every(Number.isFinite)) bad++;
    }
  }
  const junk = fill({ drawnKind: 'nonsense', drawnSize: NaN, drawnHue: 'red', drawnCount: Infinity }, NaN);
  check('(a) every figure at every dial\'s ends is finite, there, and fits its buffer', bad === 0 && least > 0 && most < DRAWN_MAX && junk.n > 0 && [...junk.list].every(Number.isFinite),
    `${tried} frames, ${least} to ${most} pieces of ${DRAWN_MAX}, ${bad} not finite`);
}

// ── (b)–(d) need the looks, which import the app: the page hands them over ──
const lab = await openLab({ entry: 'scripts/drawn-entry.ts' });
try {
  const looks = await lab.page.evaluate(() => window.drawnLab.looks());
  check('six looks, two of each kind', looks.length === 6 && new Set(looks.map(l => l.settings.drawnKind)).size === 6, looks.map(l => l.id).join(', '));
  /** Each piece's own change between two frames of one figure: place, size, weight and light. */
  const moved = (a, b) => {
    const n = Math.min(a.n, b.n), out = new Float64Array(n);
    for (let i = 0; i < n; i++) for (let k = 0; k < DRAWN_FLOATS; k++) out[i] += Math.abs(a.list[i * DRAWN_FLOATS + k] - b.list[i * DRAWN_FLOATS + k]);
    return out;
  };
  const cos = (a, b) => { let d = 0, p = 0, q = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) { d += a[i] * b[i]; p += a[i] ** 2; q += b[i] ** 2; } return d / Math.sqrt(p * q || 1); };
  {
    // Named here, look by look, so a cord that goes missing is a fault and not one part fewer to ask about.
    const WIRED = { 'liquid-tunnel': 'Kick Snare', 'star-gate': 'Kick Snare' };
    const lines = [], dead = [], same = [];
    for (const l of looks) {
      const rest = fill(l.settings, 5.3), parts = {};
      for (const m of l.settings.sceneMappings.filter(m => /^drawn(Kick|Snare|Hats)$/.test(m.setting))) {
        const f = moved(rest, fill({ ...l.settings, [m.setting]: Math.min(1, m.depth) }, 5.3));
        parts[m.setting] = f;
        if (Math.max(...f) < 0.02) dead.push(`${l.id} ${m.setting}`);
      }
      const want = WIRED[l.id] ?? 'Kick Snare Hats', got = ['Kick', 'Snare', 'Hats'].filter(k => parts[`drawn${k}`]).join(' ');
      if (got !== want) dead.push(`${l.id} wires ${got}, not ${want}`);
      const names = Object.keys(parts), c = Math.max(...names.flatMap((a, i) => names.slice(i + 1).map(b => cos(parts[a], parts[b]))));
      if (c > 0.97) same.push(l.id);
      lines.push(`${l.id} ${c.toFixed(2)}`);
    }
    check('(b) every wired part of the drums moves the figure, and no two parts are the same', !dead.length && !same.length,
      `the closest two parts, 1 the same: ${lines.join(', ')}${dead.length ? `; ${dead}` : ''}`);
  }
  {
    const c = stageClocks(), s = { drawnLight: 1, drawnSpeed: 1 };
    for (let i = 0; i < 600; i++) turnClocks(c, 1 / 60, s);
    const before = c.drawn; turnClocks(c, 1 / 60, { ...s, drawnSpeed: 4 });
    const jump = c.drawn - before;
    // Its weight: a move of 3 in speed is 1.9 of the way there a second and a half on, going up, and three seconds on, coming down.
    const pace = (c, sec, speed) => { let was = 0; for (let i = 0; i < sec * 60; i++) { was = c.drawn; turnClocks(c, 1 / 60, { ...s, drawnSpeed: speed }); } return (c.drawn - was) * 60 / 0.5; };
    const up = pace(c, 1.5, 4);
    for (let i = 0; i < 1200; i++) turnClocks(c, 1 / 60, { ...s, drawnSpeed: 4 });
    const at4 = c.drawn; turnClocks(c, 1 / 60, { ...s, drawnSpeed: 4 });
    const full = (c.drawn - at4) * 60 / 0.5, down = pace(c, 3, 1), naive = 4 * 0.5 * (601 / 60) - 0.5 * (600 / 60);
    const off = stageClocks(); turnClocks(off, 1, { drawnLight: 0, drawnSpeed: 1 });
    check('(c) a new speed carries on from where the figure is', Math.abs(before - 5) < 1e-6 && jump > 0 && jump < 0.012 && naive > 1 && full > 3.9 && Math.abs(up - 2.9) < 0.15 && Math.abs(down - 2.1) < 0.15 && off.drawn === 0,
      `${jump.toFixed(3)} of a move on the frame the speed went from 1 to 4, ${up.toFixed(2)}× a second and a half on, ${full.toFixed(2)}× at last, ${down.toFixed(2)}× three seconds after it is put back to 1; speed × time would jump ${naive.toFixed(1)}`);
  }
  {
    const s = looks.find(l => l.id === 'cut-paper').settings;
    // The two big forms, by place alone: a shape turning where it stands has not gone anywhere.
    const places = f => Array.from({ length: f.n }, (_, i) => i * DRAWN_FLOATS).filter(o => (f.list[o + 5] === P_DISC && f.list[o + 2] > 0.2 && f.list[o + 2] < 0.5) || f.list[o + 5] === P_HALF).map(o => [f.list[o], f.list[o + 1]]);
    const steps = Array.from({ length: 12 }, (_, i) => { const a = places(fill(s, i + 0.8)), b = places(fill(s, i + 1.8)); return a.length === 2 && b.length === 2 ? Math.min(...a.map(([x, y], k) => Math.hypot(b[k][0] - x, b[k][1] - y))) : 0; });
    const wall = looks.find(l => l.id === 'liquid-tiles').settings, a = fill(wall, 6.99), b = fill(wall, 7.99);
    let turns = 0, quarter = 0;
    for (let o = 0; o < a.n * DRAWN_FLOATS; o += DRAWN_FLOATS) if (a.list[o + 5] === P_HALF) { turns++; if (Math.abs(Math.abs(b.list[o + 4] - a.list[o + 4]) - Math.PI / 2) < 0.02) quarter++; }
    check('(d) every move leaves the big shapes standing somewhere else, and every tile a quarter turn on', Math.min(...steps) > 0.15 && turns > 3 && quarter === turns,
      `least ${Math.min(...steps).toFixed(2)} of the short side, most ${Math.max(...steps).toFixed(2)}, over twelve moves; ${quarter} of ${turns} half-disc tiles a quarter turn on`);
  }

  // ── The drawn half ───────────────────────────────────────────────────
  const W = 320, H = 180, BW = 640, BH = 360;
  // The tunnel at the moment of its first five moves when its far end stands furthest off the middle both ways, so a bend left out, turned over or a wrong size shows.
  const TUNNEL = { drawnKind: 'tunnel', drawnLiquid: 1, drawnCount: 0, drawnTwist: 0.5, drawnSize: 0.5 }, STRIDE = 2.6;
  const off = (t, z) => [bendX(t * STRIDE + z) - bendX(t * STRIDE), bendY(t * STRIDE + z) - bendY(t * STRIDE)];
  let T = 0; for (let t = 0; t < 4.6; t += 0.05) if (Math.min(...off(t, 4).map(Math.abs)) > Math.min(...off(T, 4).map(Math.abs))) T = t;
  const GATE = { drawnKind: 'gate', drawnLiquid: 1, drawnCount: 0, drawnTwist: 0.5, drawnSize: 0.5 };
  // Part way through a quarter turn, when a window that did not turn would show.
  const TILES = { drawnKind: 'tiles', drawnLiquid: 1, drawnCount: 0.4, drawnSize: 0.5 }, TILE_T = 5.36;
  const r = await lab.page.evaluate(async ({ W, H, BW, BH, T, TUNNEL, GATE, TILES, TILE_T }) => {
    const L = window.drawnLab, looks = L.looks(), out = {};
    const diff = (a, b) => { let n = 0, big = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d) n++; if (d > 24) big++; } return [n / (a.length / 4), big / (a.length / 4)]; };
    const mean = a => { let t = 0; for (let i = 0; i < a.length; i += 4) t += a[i] + a[i + 1] + a[i + 2]; return t / (a.length / 4 * 3); };
    out.off = []; out.on = []; out.dark = []; out.lit = []; out.wet = [];
    for (const l of looks) {
      const s = l.settings;
      const plain = await L.frame(W, H, s, 5.3, { skip: true });
      out.off.push(diff(plain, await L.frame(W, H, { ...s, drawnLight: 0 }, 5.3))[0]);
      const on = await L.frame(W, H, s, 5.3);
      out.on.push(diff(plain, on)[1]);
      out.lit.push(mean(on));
      out.dark.push((await L.frame(W, H, s, 5.3, { dimmer: 0 })).reduce((m, v, i) => (i % 4 < 3 && v > m ? v : m), 0));
      out.wet.push([l.id, ...diff(on, await L.frame(W, H, s, 5.3, { flat: [0.1, 0.6, 0.7] }))]);
    }
    const bytes = async (s, t, o) => Array.from(await L.frame(BW, BH, { drawnLight: 1, drawnGlow: 0, ...s }, t, o));
    out.wallX = await bytes(TUNNEL, T, { bands: [6, 1] });
    out.wallY = await bytes(TUNNEL, T, { bands: [1, 6] });
    out.gateY = await bytes(GATE, T, { bands: [1, 6] });
    out.rings = await bytes({ ...TUNNEL, drawnLiquid: 0 }, T, { flat: [0, 0, 0] });
    out.tiles = await bytes(TILES, TILE_T, { bands: [24, 1] });
    out.fades = [['liquid-tunnel', 'classic'], ['classic', 'laser-fans'], ['liquid-tunnel', 'laser-fans'], ['cut-paper', 'star-gate']].map(([a, b]) => ({ a, b, ...L.fade(a, b, 60) }));
    out.errors = L.errors();
    return out;
  }, { W, H, BW, BH, T, TUNNEL, GATE, TILES, TILE_T });
  check('the shaders compile and draw without a validation error', r.errors.length === 0, r.errors.join(' | ').slice(0, 300));
  check('(e) at 0 the frame is the same to the byte; at 1 it is not', Math.max(...r.off) === 0 && Math.min(...r.on) > 0.2, `changed at 0: ${Math.max(...r.off)}; at 1, at least ${(100 * Math.min(...r.on)).toFixed(0)}% of the frame`);
  check('(f) the dimmer blacks the figure out', Math.max(...r.dark) <= 1 && Math.min(...r.lit) > 5, `brightest byte at dimmer 0: ${Math.max(...r.dark)}; mean at full ${r.lit.map(v => v.toFixed(0)).join(', ')}`);
  {
    const wet = new Map(r.wet.map(([id, any, big]) => [id, { any, big }]));
    check('(g) the liquid is seen in the tiles, the tunnel and the gate, and not in the paper or the fans',
      ['liquid-tiles', 'liquid-tunnel', 'star-gate'].every(id => wet.get(id).big > 0.25) && ['cut-paper', 'laser-fans'].every(id => wet.get(id).any === 0),
      [...wet].map(([id, w]) => `${id} ${(100 * w.big).toFixed(0)}%`).join(', '));
  }
  /*
    What each pixel of the big frames should show, from this file's own sums.
    A band's colour is its number's parity; a point near a band's edge is left
    out, where the filter mixes the two. `mirror` is the shader's way of laying
    a picture past its edge (`liquidAt` in wgsl/drawn.ts).
  */
  const hx = BW / BH / 2;
  const mirror = v => Math.abs((((v * 0.5 + 0.5) % 1) + 1) % 1 * 2 - 1);
  const band = (v, n) => { const b = v * n, e = Math.abs(b - Math.round(b)); return e < 0.08 ? null : (Math.floor(b) & 1) === 1; };
  const agree = (px, say) => {
    let same = 0, n = 0;
    for (let y = 1; y < BH; y += 3) for (let x = 1; x < BW; x += 3) {
      const o = (y * BW + x) * 4, want = say((x + 0.5) / BW * 2 * hx - hx, 0.5 - (y + 0.5) / BH);
      if (want === null || px[o] + px[o + 2] < 12) continue;
      n++; if ((px[o + 2] > px[o]) === want) same++;
    }
    return [n ? same / n : 0, n];
  };
  const pct = ([a]) => `${(100 * a).toFixed(1)}%`;
  /** The wall under a pixel, by walking the depth finely, no rounds of guessing: its depth, and its angle about the tunnel's middle there. `bend` stretches the bend. */
  const f = fill(TUNNEL, T, BW, BH), wide = f.uni[13], roll = f.uni[15];
  const under = (px, py, bend) => {
    if (Math.hypot(px, py) > 0.32) return null;
    for (let z = 0.05; z < 7; z *= 1.008) {
      const [ox, oy] = off(T, z), dx = px - ox * bend * wide / z, dy = py - oy * bend * wide / z;
      if (Math.hypot(dx, dy) >= wide / z) return [z, Math.atan2(dy, dx) - roll];
    }
    return null;
  };
  const SIZES = [-1, 0, 0.7, 0.85, 1, 1.15, 1.3];
  const best = score => { const s = SIZES.map(score); return [SIZES[s.indexOf(Math.max(...s))], s]; };
  {
    const [at, all] = best(k => agree(r.wallX, (x, y) => { const w = under(x, y, k); return w && band(mirror(w[1] / (2 * Math.PI) * 4), 6); })[0]);
    check('(h) the liquid lies on walls that bend by the size `bendX` and `bendY` say', at === 1 && all[4] > 0.97, SIZES.map((k, i) => `${k}: ${(100 * all[i]).toFixed(1)}%`).join(', '));
    // The rings: the light found round each one's own circle, against the same circle with the bend another size. At T the tunnel is round.
    const lit = (x, y) => { const o = (Math.round((0.5 - y) * BH - 0.5) * BW + Math.round((x / hx + 1) / 2 * BW - 0.5)) * 4; return Math.max(r.rings[o], r.rings[o + 1], r.rings[o + 2]) || 0; };
    const gap = 15 / 8, at0 = T * STRIDE;
    const [rAt, rAll] = best(k => {
      let sum = 0, n = 0;
      for (let q = Math.ceil((at0 + 2) / gap); q * gap - at0 < 7; q++) { const z = q * gap - at0, [ox, oy] = off(T, z); for (let i = 0; i < 90; i++) { const a = i / 90 * 2 * Math.PI; sum += lit((ox * k + Math.cos(a)) * wide / z, (oy * k + Math.sin(a)) * wide / z); n++; } }
      return sum / n;
    });
    check('(h) and the rings stand where those walls are', rAt === 1 && rAll[4] > 1.5 * Math.max(...rAll.filter((_, i) => i !== 4)), `light round the ring, bend at ${SIZES.map((k, i) => `${k}: ${rAll[i].toFixed(0)}`).join(', ')}`);
  }
  {
    const down = (at) => agree(r.wallY, (x, y) => { const w = under(x, y, 1); return w && band(mirror(w[0] * 0.3 + at * 0.3), 6); });
    const gw = 0.14 + 0.3 * GATE.drawnSize;
    const gate = (at) => agree(r.gateY, (x, y) => { const z = gw / Math.max(Math.abs(y), 0.004); return z > 7 ? null : band(mirror(z * 0.3 + at * 0.3), 6); });
    const [t1, t0, g1, g0] = [down(T * STRIDE), down(0), gate(T * STRIDE * 1.3), gate(0)];
    check('(g) the liquid runs along the walls with the rings and the streaks', t1[0] > 0.97 && g1[0] > 0.97 && t0[0] < 0.8 && g0[0] < 0.8, `tunnel ${pct(t1)} of ${t1[1]} points where the clock puts them, gate ${pct(g1)} of ${g1[1]}; walls standing still would be ${pct(t0)} and ${pct(g0)}`);
    // The half-disc windows: nothing lies over them, and each turns.
    const tiles = fill(TILES, TILE_T, BW, BH), wins = [];
    for (let o = 0; o < tiles.n * DRAWN_FLOATS; o += DRAWN_FLOATS) if (tiles.list[o + 5] === P_HALF && tiles.list[o + 7] > 0) wins.push(tiles.list.slice(o, o + 5));
    const seen = turned => agree(r.tiles, (x, y) => {
      for (const [cx, cy, hw, , a] of wins) {
        const dx = x - cx, dy = y - cy, qx = Math.cos(a) * dx + Math.sin(a) * dy, qy = Math.cos(a) * dy - Math.sin(a) * dx;
        if (Math.hypot(qx, qy + hw / 2) > hw - 0.01 || qy + hw / 2 < 0.01) continue;
        return band(mirror(((cx + (turned ? qx : dx)) / hx + 1) / 2), 24);
      }
      return null;
    });
    const [yes, no] = [seen(true), seen(false)];
    check('(g) and turns with the tile it is seen through', yes[0] > 0.97 && no[0] < 0.8 && yes[1] > 500, `${pct(yes)} of ${yes[1]} points in ${wins.length} windows; a window that stayed upright would be ${pct(no)}`);
  }
  {
    // (j) A tick is a sixtieth of the change. The most light a change of figure is seen at is the light on either side of it.
    const cut = ticks => Math.max(0, ...ticks.slice(1).map((s, i) => (s.kind !== ticks[i].kind ? Math.max(s.light, ticks[i].light) : 0)));
    const own = f => ticks => ticks.slice(1, -1).every(s => (f.from.light > 0 && s.kind === f.from.kind && s.count === f.from.count) || (f.to.light > 0 && s.kind === f.to.kind && s.count === f.to.count));
    const lines = r.fades.map(f => [f, Math.max(cut(f.desk.slice(1, -1)), cut(f.stage.slice(1, -1))), own(f)(f.desk) && own(f)(f.stage)]);
    const old = r.fades.map(f => cut(f.desk.map((_, i) => ({ kind: i < 30 ? f.from.kind : f.to.kind, light: f.from.light + (f.to.light - f.from.light) * i / 60 }))));
    check('(j) a change of look never shows a figure neither look has, nor swaps one for another in the light', lines.every(([, c, o]) => c < 0.1 && o) && Math.min(...old) > 0.4,
      `${lines.map(([f, c, o]) => `${f.a} to ${f.b} ${c.toFixed(2)}${o ? '' : ' (a stranger\'s dials)'}`).join(', ')}; switched at the middle, as other choices are, ${old.map(v => v.toFixed(2)).join(', ')}`);
  }
  // ── (i) Motion and flashes ───────────────────────────────────────────
  {
    const FPS = 30, SEC = 3, w = 160, h = 90, G = 10;
    const { film, errors } = await lab.page.evaluate(async ({ FPS, SEC, w, h, G }) => {
      const L = window.drawnLab, lin = new Float32Array(256).map((_, i) => ((i / 255) <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
      const tiles = px => { const t = new Array(16 * 9).fill(0); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; t[Math.floor(y / G) * 16 + Math.floor(x / G)] += (0.2126 * lin[px[o]] + 0.7152 * lin[px[o + 1]] + 0.0722 * lin[px[o + 2]]) / (G * G); } return t; };
      const hit = (t, every, from) => { const a = ((t - from) % every + every) % every; return t < from ? 0 : Math.exp(-a / 0.12); };
      const out = {}, looks = L.looks();
      // The control: Cut Paper with its light put out by the kick and the snare, drawn through all of this.
      const strobe = { ...looks.find(l => l.id === 'cut-paper'), id: 'strobe' };
      for (const l of [...looks, strobe]) {
        const depth = k => l.settings.sceneMappings.find(m => m.setting === k)?.depth ?? 0;
        out[l.id] = [];
        for (let i = 0; i < FPS * SEC; i++) {
          const t = i / FPS;
          // Five hits a second between the kick and the snare: over the limit of three, so a figure that blinked on them would show. The liquid is bright, for the same reason: a dark one hides a gap.
          const kick = hit(t, 0.4, 0), snare = hit(t, 0.4, 0.2), hats = hit(t, 0.125, 0);
          const drums = { drawnKick: depth('drawnKick') * kick, drawnSnare: depth('drawnSnare') * snare, drawnHats: depth('drawnHats') * hats };
          if (l === strobe) drums.drawnLight = 1 - Math.max(kick, snare);
          out[l.id].push(tiles(await L.frame(w, h, { ...l.settings, ...drums }, 3 + t * 0.5 * l.settings.drawnSpeed * 1.6, { flat: [0.95, 0.9, 0.85] })));
        }
      }
      return { film: out, errors: L.errors() };
    }, { FPS, SEC, w, h, G });
    /** The largest share of the frame flashing over three times in any one second. */
    const flashing = frames => {
      const nT = frames[0].length, over = frames.map(() => 0);
      for (let k = 0; k < nT; k++) {
        const turns = []; let lo = frames[0][k], hi = lo, dir = 0;
        for (let i = 1; i < frames.length; i++) {
          const v = frames[i][k];
          if (dir >= 0) { if (v > hi) hi = v; if (hi - v >= 0.1 && v < 0.8) { turns.push(i); dir = -1; lo = v; } }
          if (dir <= 0) { if (v < lo) lo = v; if (v - lo >= 0.1 && lo < 0.8) { turns.push(i); dir = 1; hi = v; } }
        }
        for (let i = 0; i < frames.length; i++) if (turns.filter(f => f >= i && f < i + FPS).length > 6) over[i]++;
      }
      return Math.max(...over) / nT;
    };
    const still = frames => { let d = 0; for (let i = 1; i < frames.length; i++) for (let k = 0; k < frames[0].length; k++) d += Math.abs(frames[i][k] - frames[i - 1][k]); return d / (frames.length - 1) / frames[0].length; };
    const blink = Array.from({ length: FPS * SEC }, (_, i) => new Array(144).fill(Math.floor(i / FPS * 10) & 1 ? 0.6 : 0));
    const { strobe, ...ours } = film, blinks = flashing(strobe);
    check('the film drew without a validation error either', errors.length === 0, errors.join(' | ').slice(0, 300));
    const share = Object.entries(ours).map(([id, f]) => [id, flashing(f), still(f)]);
    check('(i) under a full drum kit every look moves and none flashes over a quarter of the frame', share.every(([, f, m]) => f < 0.25 && m > 0.0005) && flashing(blink) === 1 && blinks > 0.25,
      `${share.map(([id, f, m]) => `${id} ${(100 * f).toFixed(0)}% (moves ${(1000 * m).toFixed(1)})`).join(', ')}; Cut Paper put out by the kick and the snare ${(100 * blinks).toFixed(0)}%, a wall blinking at five a second ${100 * flashing(blink)}%`);
  }
} finally { await lab.close(); }
const bad = checks.filter(ok => !ok).length;
console.log(`${checks.length - bad}/${checks.length} drawn checks pass`);
process.exit(bad ? 1 : 0);
