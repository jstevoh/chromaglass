/**
 * Drawn Light (PLAN 59-20): `npm run drawn`.
 *
 * Holds the shapes, lasers and tunnels (src/lib/drawn.ts, src/gpu/drawnPass.ts)
 * to what they promise. The first half is the list of pieces, in Node; the
 * second draws the six looks through the app's own post chain on software
 * WebGPU, over a flat picture in place of the liquid. About a minute.
 *
 *  (a) Every figure, wide and upright, over a long clock and at the ends of
 *      every dial: every number finite, never more pieces than the buffer
 *      holds, never none. A settings object of nonsense is read as a figure.
 *  (b) Each part of the drums a look wires moves its figure, and the parts
 *      are different parts: what the kick moves most is not what the snare does.
 *  (c) A change of speed carries on from where the figure is. Control: a clock
 *      made as speed × time jumps.
 *  (d) The arrangements change: a second move on, the shapes stand elsewhere.
 *  (e) At 0 Drawn Light is not there: the frame is the same to the byte as one
 *      the pass was never asked for. Control: at 1 it is not.
 *  (f) The dimmer blacks the figure out, which a pass after the plate's own
 *      finish would not (gpu/drawnPass.ts). Control: at full it is lit.
 *  (g) The liquid is in the figure where the look says so: change the picture
 *      under it and Liquid Tiles, Liquid Tunnel and Star Gate change, over a
 *      good share of the frame. Control: Cut Paper and Laser Fans, which show
 *      none, do not change by a byte.
 *  (h) The rings sit on the tunnel's walls: `bend` in the shader is `bendX`
 *      and `bendY` here. A picture split into two colours is laid along the
 *      walls in bands; where the bands change is compared with where this
 *      file's own sums put it.
 *  (i) Every look moves, and none strobes: with a kick twice a second, a snare
 *      between and hats at eight, no more than a quarter of the frame flashes
 *      over three times in any second (WCAG 2.3.1's general flash: a pair of
 *      opposing changes of a tenth in relative luminance, the darker under 0.8).
 *      Control: the same count finds a wall blinking at five a second.
 */
import { DRAWN_KINDS, DRAWN_MAX, DRAWN_FLOATS, DRAWN_UNIFORMS, DRAWN_DEFAULTS, fillDrawn, bendX, bendY } from '../src/lib/drawn.ts';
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
    const lines = [], dead = [], same = [];
    for (const l of looks) {
      const rest = fill(l.settings, 5.3), parts = {};
      for (const m of l.settings.sceneMappings.filter(m => /^drawn(Kick|Snare|Hats)$/.test(m.setting))) {
        const f = moved(rest, fill({ ...l.settings, [m.setting]: Math.min(1, m.depth) }, 5.3));
        parts[m.setting] = f;
        if (Math.max(...f) < 0.02) dead.push(`${l.id} ${m.setting}`);
      }
      const c = cos(parts.drawnKick, parts.drawnSnare);
      if (c > 0.97) same.push(l.id);
      lines.push(`${l.id} ${c.toFixed(2)}`);
    }
    check('(b) every wired part of the drums moves the figure, and the kick\'s part is not the snare\'s', !dead.length && !same.length,
      `kick against snare, 1 the same: ${lines.join(', ')}${dead.length ? `; nothing moved: ${dead}` : ''}`);
  }
  {
    const c = stageClocks(), s = { drawnLight: 1, drawnSpeed: 1 };
    for (let i = 0; i < 600; i++) turnClocks(c, 1 / 60, s);
    const before = c.drawn; turnClocks(c, 1 / 60, { ...s, drawnSpeed: 4 });
    const jump = c.drawn - before;
    for (let i = 0; i < 600; i++) turnClocks(c, 1 / 60, { ...s, drawnSpeed: 4 });
    const at4 = c.drawn; turnClocks(c, 1 / 60, { ...s, drawnSpeed: 4 });
    const full = (c.drawn - at4) * 60 / 0.5, naive = 4 * 0.5 * (601 / 60) - 0.5 * (600 / 60);
    const off = stageClocks(); turnClocks(off, 1, { drawnLight: 0, drawnSpeed: 1 });
    check('(c) a new speed carries on from where the figure is', Math.abs(before - 5) < 1e-6 && jump > 0 && jump < 0.04 && naive > 1 && full > 3.9 && off.drawn === 0,
      `${jump.toFixed(3)} of a move on the frame the speed went from 1 to 4, ${full.toFixed(2)}× ten seconds on; speed × time would jump ${naive.toFixed(1)}`);
  }
  {
    const s = looks.find(l => l.id === 'cut-paper').settings;
    const steps = Array.from({ length: 12 }, (_, i) => { const m = moved(fill(s, i + 0.8), fill(s, i + 1.8)); return m.reduce((a, b) => a + b, 0) / m.length; });
    check('(d) every move leaves the shapes standing somewhere else', Math.min(...steps) > 0.15, `least ${Math.min(...steps).toFixed(2)}, most ${Math.max(...steps).toFixed(2)} mean change a piece over twelve moves`);
  }

  // ── The drawn half ───────────────────────────────────────────────────
  const W = 320, H = 180;
  const r = await lab.page.evaluate(async ({ W, H }) => {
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
      out.wet.push([l.id, ...diff(on, await L.frame(W, H, s, 5.3, { left: [0.1, 0.6, 0.7] }))]);
    }
    // (h) A straight split, laid down a round tunnel's walls: red and blue halves, no rings to speak of, no light lost to the haze but the wall's own.
    out.wall = Array.from(await L.frame(W, H, { drawnLight: 1, drawnKind: 'tunnel', drawnLiquid: 1, drawnCount: 0, drawnGlow: 0, drawnTwist: 0.5, drawnSize: 0.5 }, 1.3, { left: [1, 0, 0], right: [0, 0, 1] }));
    out.errors = L.errors();
    return out;
  }, { W, H });
  check('the shaders compile and draw without a validation error', r.errors.length === 0, r.errors.join(' | ').slice(0, 300));
  check('(e) at 0 the frame is the same to the byte; at 1 it is not', Math.max(...r.off) === 0 && Math.min(...r.on) > 0.2, `changed at 0: ${Math.max(...r.off)}; at 1, at least ${(100 * Math.min(...r.on)).toFixed(0)}% of the frame`);
  check('(f) the dimmer blacks the figure out', Math.max(...r.dark) <= 1 && Math.min(...r.lit) > 5, `brightest byte at dimmer 0: ${Math.max(...r.dark)}; mean at full ${r.lit.map(v => v.toFixed(0)).join(', ')}`);
  {
    const wet = new Map(r.wet.map(([id, any, big]) => [id, { any, big }]));
    check('(g) the liquid is seen in the tiles, the tunnel and the gate, and not in the paper or the fans',
      ['liquid-tiles', 'liquid-tunnel', 'star-gate'].every(id => wet.get(id).big > 0.25) && ['cut-paper', 'laser-fans'].every(id => wet.get(id).any === 0),
      [...wet].map(([id, w]) => `${id} ${(100 * w.big).toFixed(0)}%`).join(', '));
  }
  {
    /*
      Down the wall the picture runs in u = 4a/2π, mirrored (wgsl/drawn.ts):
      the split falls where that crosses a whole and a half. For each pixel
      this side finds its angle about the bent tunnel's middle by walking the
      depth finely, no rounds of guessing, and says red or blue.
    */
    const f = fill({ drawnKind: 'tunnel', drawnLiquid: 1, drawnCount: 0, drawnGlow: 0, drawnTwist: 0.5, drawnSize: 0.5 }, 1.3, W, H);
    const at = 1.3 * 2.6, wide = f.uni[13], roll = f.uni[15], hx = W / H / 2;
    const say = (bend) => {
      let agree = 0, n = 0;
      for (let y = 1; y < H; y += 3) for (let x = 1; x < W; x += 3) {
        const px = (x + 0.5) / W * 2 * hx - hx, py = 0.5 - (y + 0.5) / H;
        // Round the middle, where the walls are far off and the bend has moved them: near the eye a bent tunnel is a straight one.
        if (Math.hypot(px, py) > 0.28) continue;
        // The nearest wall the ray meets: the first depth where it is outside the tunnel.
        let z = 0.05; const mid = z => bend ? [(bendX(at + z) - bendX(at)) * wide / z, (bendY(at + z) - bendY(at)) * wide / z] : [0, 0];
        for (; z < 7; z *= 1.01) { const [cx, cy] = mid(z); if (Math.hypot(px - cx, py - cy) >= wide / z) break; }
        if (z >= 7) continue;
        const [cx, cy] = mid(z), a = Math.atan2(py - cy, px - cx) - roll, u = a / (2 * Math.PI) * 4;
        const m = Math.abs((((u * 0.5 + 0.5) % 1 + 1) % 1) * 2 - 1);
        if (Math.abs(m - 0.5) < 0.04) continue;
        const o = (y * W + x) * 4, red = r.wall[o] > r.wall[o + 2];
        n++; if (red === (m < 0.5)) agree++;
      }
      return [agree / n, n];
    };
    const [bent, n] = say(true), [straight] = say(false);
    check('(h) the walls bend as the rings do', bent > 0.97 && straight < bent - 0.04, `${(100 * bent).toFixed(1)}% of ${n} points on the side this file's sums say; a straight tunnel's sums get ${(100 * straight).toFixed(1)}%`);
  }
  // ── (i) Motion and flashes ───────────────────────────────────────────
  {
    const FPS = 30, SEC = 3, w = 160, h = 90, G = 10;
    const film = await lab.page.evaluate(async ({ FPS, SEC, w, h, G }) => {
      const L = window.drawnLab, lin = new Float32Array(256).map((_, i) => ((i / 255) <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
      const tiles = px => { const t = new Array(16 * 9).fill(0); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; t[Math.floor(y / G) * 16 + Math.floor(x / G)] += (0.2126 * lin[px[o]] + 0.7152 * lin[px[o + 1]] + 0.0722 * lin[px[o + 2]]) / (G * G); } return t; };
      const hit = (t, every, from) => { const a = ((t - from) % every + every) % every; return t < from ? 0 : Math.exp(-a / 0.12); };
      const out = {};
      for (const l of L.looks()) {
        const depth = k => l.settings.sceneMappings.find(m => m.setting === k)?.depth ?? 0;
        out[l.id] = [];
        for (let i = 0; i < FPS * SEC; i++) {
          const t = i / FPS;
          out[l.id].push(tiles(await L.frame(w, h, { ...l.settings, drawnKick: depth('drawnKick') * hit(t, 0.5, 0), drawnSnare: depth('drawnSnare') * hit(t, 1, 0.5), drawnHats: depth('drawnHats') * hit(t, 0.125, 0) }, 3 + t * 0.5 * l.settings.drawnSpeed * 1.6)));
        }
      }
      return out;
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
    const share = Object.entries(film).map(([id, f]) => [id, flashing(f), still(f)]);
    check('(i) under a full drum kit every look moves and none flashes over a quarter of the frame', share.every(([, f, m]) => f < 0.25 && m > 0.0005) && flashing(blink) === 1,
      `${share.map(([id, f, m]) => `${id} ${(100 * f).toFixed(0)}% (moves ${(1000 * m).toFixed(1)})`).join(', ')}; a wall blinking at five a second ${100 * flashing(blink)}%`);
  }
} finally { await lab.close(); }
const bad = checks.filter(ok => !ok).length;
console.log(`${checks.length - bad}/${checks.length} drawn checks pass`);
process.exit(bad ? 1 : 0);
