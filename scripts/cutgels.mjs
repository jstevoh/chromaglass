/**
 * Cut Gels and the slit-scan camera (PLAN 59-20): `npm run cutgels`.
 *
 * The owner's rule for these looks is physical objects and camera effects as
 * analogue as possible, and no light that is drawn. So this holds them to what
 * the real things do. The first part is the list of pieces, in Node; the rest
 * runs the app's own post chain on software WebGPU over made pictures in place
 * of the liquid. About a minute.
 *
 *  (a) Every arrangement (src/lib/cutGels.ts), wide and upright, over a long
 *      clock and at the ends of every dial: every number finite, never more
 *      pieces than the buffer holds, never none. Nonsense is read as gels.
 *  (b) Each part of the drums a look wires moves its pieces, and the parts are
 *      different parts: what the kick moves most is not what the snare does.
 *  (c) A change of speed carries on from where the hand is. Control: a clock
 *      made as speed × time jumps.
 *  (d) The arrangements change: a second move on, the big pieces lie elsewhere
 *      and every tile has turned a quarter.
 *  (e) At 0 neither is there: the frame is the same to the byte as one the
 *      passes were never asked for. Control: at 1 it is not.
 *  (f) The dimmer blacks them out. Control: at full they are lit.
 *  (g) Nothing gives off light: over a plate with no light on it, every look
 *      is black. (Where Cut Liquid leaves some of the bare lamp showing, its
 *      looks are asked with the liquid all there.) And over a lit one a gel
 *      never makes a pixel brighter.
 *  (h) Two gels crossed let through the product of what each does: the frame
 *      against this file's own sum of every piece over a point. Control: the
 *      top piece alone, which is how paint would look.
 *  (i) Black card stops the lamp and its holes show the liquid under them
 *      untouched, where the pieces are and nowhere else, and as much with
 *      the card half laid, which is every fade to or from it.
 *  (j) The slit-scan film. A plate that goes from red to blue is blue as far
 *      out as the film that ran since then reaches, and no further, and the
 *      edge comes toward you; the same at thirty frames a second and a hundred
 *      and twenty, and still when the show is paused. Control: a film run at
 *      half the speed puts the edge elsewhere. The slit sees the line it
 *      stands on: a ring held inside a disc sees the disc and one held outside
 *      does not, and a swept one sees both; left stays left.
 *      And no frame shows in it: under a light that rises and falls smoothly
 *      the near wall does too, where film printed a whole frame at a time was
 *      a staircase. Control: the same light, changed every fourth frame.
 *  (k) A kick on the slit's lamp is a bright band, that runs down the walls.
 *  (l) Every look moves with the drums silent, and none strobes: with kick and snare by turns, five
 *      hits a second, and hats at eight, over a bright liquid, no more than a
 *      quarter of the frame flashes over three times in any second (WCAG
 *      2.3.1's general flash: a pair of opposing changes of a tenth in relative
 *      luminance, the darker under 0.8). Controls: a look whose pieces go on
 *      and off with the drums, and a wall blinking at five a second.
 *  (m) A change of look, by the desk's fade and by a sequencer's glide, never
 *      shows pieces or a slit neither look has, and swaps one kind for another
 *      only when there is none of it. Control: this file's own sum of the kind
 *      switched at the middle, as other choices are; it shows the bar can
 *      fail, not what the app once did.
 *
 * What it cannot see is whether the app calls any of this (engine/frame/draw.ts):
 * that needs the app on a real GPU (PLAN 59-20d).
 */
import { CUT_KINDS, CUT_MAX, CUT_FLOATS, CUT_UNIFORMS, CUT_DEFAULTS, P_BOX, P_DISC, P_HALF, P_QUARTER, P_TRIANGLE, P_RING, fillGels } from '../src/lib/cutGels.ts';
import { stageClocks, turnClocks } from '../src/lib/stageClocks.ts';
import { SLIT_GEL, SLIT_GEL_SPAN, SLIT_LAMP_READY, stepSlitLamp } from '../src/lib/slitScan.ts';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const list = new Float32Array(CUT_MAX * CUT_FLOATS), uni = new Float32Array(CUT_UNIFORMS);
const fill = (s, t, w = 1920, h = 1080) => { list.fill(NaN); const n = fillGels(list, uni, { ...CUT_DEFAULTS, cutGels: 1, ...s }, t, w, h); return { n, list: list.slice(0, n * CUT_FLOATS), uni: uni.slice() }; };
const pct = v => `${(100 * v).toFixed(1)}%`;

// ── (a) ────────────────────────────────────────────────────────────────
{
  let bad = 0, most = 0, least = Infinity, tried = 0;
  const DIALS = Object.keys(CUT_DEFAULTS).filter(k => typeof CUT_DEFAULTS[k] === 'number' && k !== 'cutGels');
  for (const { id } of CUT_KINDS) for (const [w, h] of [[1920, 1080], [390, 844], [3840, 1080], [7680, 1080], [1080, 5760]]) {
    const cases = [{}, ...DIALS.flatMap(k => [{ [k]: 0 }, { [k]: k === 'cutHue' ? 360 : k === 'cutSpeed' ? 4 : 1 }]), Object.fromEntries(DIALS.map(k => [k, 1])), Object.fromEntries(DIALS.map(k => [k, 0]))];
    for (const c of cases) for (const t of [0, 0.37, 7.7, 803.21, 39999.5]) {
      const f = fill({ ...c, cutKind: id }, t, w, h);
      tried++; most = Math.max(most, f.n); least = Math.min(least, f.n);
      if (![...f.list].every(Number.isFinite) || ![...f.uni].every(Number.isFinite)) bad++;
    }
  }
  const junk = fill({ cutKind: 'nonsense', cutSize: NaN, cutHue: 'red', cutCount: Infinity }, NaN);
  check('(a) every arrangement at every dial\'s ends is finite, there, and fits its buffer', bad === 0 && least > 0 && most < CUT_MAX && junk.n > 0 && [...junk.list].every(Number.isFinite),
    `${tried} frames, ${least} to ${most} pieces of ${CUT_MAX}, ${bad} not finite`);
}

// ── (b)–(d) need the looks, which import the app: the page hands them over ──
const lab = await openLab({ entry: 'scripts/cutgels-entry.ts' });
try {
  const looks = await lab.page.evaluate(() => window.gelLab.looks());
  const gels = looks.filter(l => l.settings.cutGels > 0), slits = looks.filter(l => l.settings.slitScan > 0);
  check('four looks with pieces on the glass, of three kinds and no two alike, and two filmed through a slit, each its own shape', gels.length === 4 && slits.length === 2 && looks.length === 6 && new Set(gels.map(l => `${l.settings.cutKind} ${(l.settings.cutLiquid ?? 1) > 0.25}`)).size === 4
    && new Set(gels.map(l => l.settings.cutKind)).size === 3 && new Set(slits.map(l => l.settings.slitShape)).size === 2, looks.map(l => l.id).join(', '));
  {
    // A ring held in the short side never reaches a dish's rim; a slit as wide as the frame ends past it (gpu/wgsl/slitScan.ts), and its film has the black there in it.
    const wide = slits.filter(l => l.settings.slitShape !== 'tunnel'), lace = await lab.page.evaluate(() => window.gelLab.dish('saffron-lace'));
    check('no slit as wide as the frame films past the edge of a dish', wide.length > 0 && wide.every(l => (l.settings.dishVignette ?? 0) === 0) && lace > 0, `Dish Edge ${wide.map(l => `${l.id} ${l.settings.dishVignette ?? 0}`).join(', ')}; Saffron Lace, which it is copied from, ${lace}`);
  }
  /** Each piece's own change between two frames of one arrangement: place, size, turn and lift. */
  const moved = (a, b) => {
    const n = Math.min(a.n, b.n), out = new Float64Array(n);
    for (let i = 0; i < n; i++) for (let k = 0; k < CUT_FLOATS; k++) out[i] += Math.abs(a.list[i * CUT_FLOATS + k] - b.list[i * CUT_FLOATS + k]);
    return out;
  };
  const cos = (a, b) => { let d = 0, p = 0, q = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) { d += a[i] * b[i]; p += a[i] ** 2; q += b[i] ** 2; } return d / Math.sqrt(p * q || 1); };
  {
    const lines = [], dead = [], same = [];
    for (const l of gels) {
      const rest = fill(l.settings, 5.3), parts = {};
      for (const m of l.settings.sceneMappings.filter(m => /^cut(Kick|Snare|Hats)$/.test(m.setting))) {
        const f = moved(rest, fill({ ...l.settings, [m.setting]: Math.min(1, m.depth) }, 5.3));
        parts[m.setting] = f;
        if (Math.max(...f) < 0.05) dead.push(`${l.id} ${m.setting}`);
      }
      // Named here, so a cord that goes missing is a fault and not one part fewer to ask about.
      const got = ['Kick', 'Snare', 'Hats'].filter(k => parts[`cut${k}`]).join(' ');
      if (got !== 'Kick Snare Hats') dead.push(`${l.id} wires ${got}`);
      const names = Object.keys(parts), c = Math.max(...names.flatMap((a, i) => names.slice(i + 1).map(b => cos(parts[a], parts[b]))));
      if (c > 0.97) same.push(l.id);
      lines.push(`${l.id} ${c.toFixed(2)}`);
    }
    for (const l of slits) for (const k of ['slitFlash', 'slitGel', 'slitShut']) if (!l.settings.sceneMappings.some(m => m.setting === k && m.depth > 0.1)) dead.push(`${l.id} has no cord on ${k}`);
    check('(b) every wired part of the drums moves its pieces, and no two parts are the same', !dead.length && !same.length,
      `the closest two parts, 1 the same: ${lines.join(', ')}${dead.length ? `; ${dead}` : ''}`);
  }
  {
    const c = stageClocks(), s = { cutGels: 1, cutSpeed: 1 };
    for (let i = 0; i < 600; i++) turnClocks(c, 1 / 60, s);
    const before = c.cut; turnClocks(c, 1 / 60, { ...s, cutSpeed: 4 });
    const jump = c.cut - before;
    // Its weight: a move of 3 in speed is 1.9 of the way there a second and a half on, going up, and three seconds on, coming down.
    const pace = (c, sec, speed) => { let was = 0; for (let i = 0; i < sec * 60; i++) { was = c.cut; turnClocks(c, 1 / 60, { ...s, cutSpeed: speed }); } return (c.cut - was) * 60 / 0.5; };
    const up = pace(c, 1.5, 4);
    for (let i = 0; i < 1200; i++) turnClocks(c, 1 / 60, { ...s, cutSpeed: 4 });
    const at4 = c.cut; turnClocks(c, 1 / 60, { ...s, cutSpeed: 4 });
    const full = (c.cut - at4) * 60 / 0.5, down = pace(c, 3, 1), naive = 4 * 0.5 * (601 / 60) - 0.5 * (600 / 60);
    const off = stageClocks(); turnClocks(off, 1, { cutGels: 0, cutSpeed: 1 });
    check('(c) a new speed carries on from where the hand is', Math.abs(before - 5) < 1e-6 && jump > 0 && jump < 0.012 && naive > 1 && full > 3.9 && Math.abs(up - 2.9) < 0.15 && Math.abs(down - 2.1) < 0.15 && off.cut === 0,
      `${jump.toFixed(3)} of a move on the frame the speed went from 1 to 4, ${up.toFixed(2)}× a second and a half on, ${full.toFixed(2)}× at last, ${down.toFixed(2)}× three seconds after it is put back to 1; speed × time would jump ${naive.toFixed(1)}`);
  }
  {
    const s = gels.find(l => l.id === 'cut-gels').settings;
    // The two big pieces, by place alone: one turning where it lies has not gone anywhere.
    const places = f => { const at = Array.from({ length: f.n }, (_, i) => i * CUT_FLOATS), half = at.findIndex(o => f.list[o + 5] === P_HALF); return [at[1], at[half]].map(o => [f.list[o], f.list[o + 1]]); };
    const steps = Array.from({ length: 12 }, (_, i) => { const a = places(fill(s, i + 0.8)), b = places(fill(s, i + 1.8)); return Math.min(...a.map(([x, y], k) => Math.hypot(b[k][0] - x, b[k][1] - y))); });
    const wall = gels.find(l => l.id === 'gel-tiles').settings, a = fill(wall, 6.99), b = fill(wall, 7.99);
    let turns = 0, quarter = 0;
    for (let o = 0; o < a.n * CUT_FLOATS; o += CUT_FLOATS) if (a.list[o + 5] === P_HALF) { turns++; if (Math.abs(Math.abs(b.list[o + 4] - a.list[o + 4]) - Math.PI / 2) < 0.02) quarter++; }
    check('(d) every move leaves the big pieces lying somewhere else, and every tile a quarter turn on', Math.min(...steps) > 0.15 && turns > 3 && quarter === turns,
      `least ${Math.min(...steps).toFixed(2)} of the short side, most ${Math.max(...steps).toFixed(2)}, over twelve moves; ${quarter} of ${turns} half-disc tiles a quarter turn on`);
  }

  // ── What is drawn ────────────────────────────────────────────────────
  const W = 320, H = 180, BW = 640, BH = 360, T = 4.9;
  // The slit held still over the middle of its reach, no turn: what the film shows is only when.
  const HELD = { slitScan: 1, slitShape: 'tunnel', slitSpeed: 1, slitReach: 0, slitAt: 0.5, slitSweep: 0, slitTurn: 0, slitFlash: 0, slitGel: 0, slitShut: 0 };
  const r = await lab.page.evaluate(async ({ W, H, BW, BH, T, HELD }) => {
    const L = window.gelLab, looks = L.looks(), out = {};
    const RED = 'vec3f(0.8, 0.1, 0.1)', BLUE = 'vec3f(0.1, 0.1, 0.8)', LIT = 'vec3f(0.9, 0.8, 0.7)';
    const top = a => a.reduce((m, v, i) => (i % 4 < 3 && v > m ? v : m), 0);
    const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 0) n++; return n / (a.length / 4); };
    const mean = a => { let t = 0; for (let i = 0; i < a.length; i += 4) t += a[i] + a[i + 1] + a[i + 2]; return t / (a.length / 4 * 3); };
    // A picture with something in it, for the looks to change.
    const PIC = 'vec3f(0.5 + 0.4 * sin(p.x * 23), 0.4 + 0.3 * cos(p.y * 31), 0.5 + 0.4 * sin(p.x * 7 + p.y * 11))';
    out.off = []; out.on = []; out.dark = []; out.lit = []; out.none = []; out.brighter = []; out.lamp = [];
    for (const l of looks) {
      const s = l.settings, at = { turn: T, seconds: 1, pic: PIC };
      L.cut(); const plain = await L.frame(W, H, s, { ...at, skip: true });
      L.cut(); out.off.push(diff(plain, await L.frame(W, H, { ...s, cutGels: 0, slitScan: 0 }, at)));
      L.cut(); const on = await L.frame(W, H, s, at);
      out.on.push(diff(plain, on)); out.lit.push(mean(on));
      L.cut(); out.dark.push(top(await L.frame(W, H, s, { ...at, dimmer: 0 })));
      L.cut(); out.none.push(top(await L.frame(W, H, { ...s, cutLiquid: 1 }, { ...at, pic: 'vec3f(0)' })));
      L.cut(); out.lamp.push(top(await L.frame(W, H, s, { ...at, pic: 'vec3f(0)' })));
      if (s.cutGels > 0) { const g = await L.frame(W, H, { ...s, cutLiquid: 1 }, at); let m = -255; for (let i = 0; i < g.length; i++) if (i % 4 < 3) m = Math.max(m, g[i] - plain[i]); out.brighter.push(m); }
    }
    L.cut();
    // As text: seventeen of these as lists of numbers closed the page on the way back.
    const bytes = async (s, o) => { const a = await L.frame(BW, BH, s, o); let t = ''; for (let i = 0; i < a.length; i += 8192) t += String.fromCharCode(...a.subarray(i, i + 8192)); return `px:${btoa(t)}`; };
    out.gels = await bytes({ ...looks.find(l => l.id === 'cut-gels').settings, cutLiquid: 1, cutLift: 0 }, { turn: T, pic: LIT });
    out.tiles = await bytes({ ...looks.find(l => l.id === 'gel-tiles').settings, cutLiquid: 1, cutLift: 0 }, { turn: T, pic: LIT });
    out.card = await bytes({ ...looks.find(l => l.id === 'black-card').settings, cutLift: 0 }, { turn: T, pic: PIC });
    out.under = await bytes({}, { turn: T, pic: PIC });
    out.halfCard = await bytes({ ...looks.find(l => l.id === 'black-card').settings, cutLift: 0, cutGels: 0.5 }, { turn: T, pic: PIC });
    // A frame nobody looks at is drawn small: the film is the same size whatever the wall's is.
    const SW = 64, SH = 36;
    /** Film run at `fps`: red for `red` seconds, then blue for `blue`; the last frame. */
    const film = async (s, fps, red, blue, after = 0) => {
      L.cut();
      const n = Math.round((red + blue) * fps);
      for (let i = 0; i < n; i++) await L.frame(SW, SH, s, { seconds: i / fps, pic: i / fps < red - 1e-9 ? RED : BLUE }, false);
      for (let i = 0; i < after; i++) await L.frame(SW, SH, s, { seconds: n / fps, pic: RED }, false);
      return bytes(s, { seconds: n / fps, pic: BLUE });
    };
    out.film = { a: await film(HELD, 60, 0.5, 0.5), b: await film(HELD, 60, 0.5, 1), slow: await film(HELD, 30, 0.5, 1), fast: await film(HELD, 120, 0.5, 1), half: await film({ ...HELD, slitSpeed: 0.5 }, 60, 0.5, 1), paused: await film(HELD, 60, 0.5, 1, 20) };
    // A light going smoothly up and down, long enough that it has run to the near wall; `hold` frames to each of its steps.
    const swell = async hold => {
      L.cut();
      const at = i => ({ seconds: i / 60, pic: `vec3f(${(0.5 + 0.4 * Math.sin(Math.floor(i / hold) * hold / 60 * 9)).toFixed(5)})` });
      for (let i = 0; i < 170; i++) await L.frame(SW, SH, HELD, at(i), false);
      return bytes(HELD, at(170));
    };
    out.swell = { smooth: await swell(1), held: await swell(4) };
    const seen = async (s, pic) => { L.cut(); return bytes({ ...HELD, ...s }, { seconds: 1, pic }); };
    const DISC = `select(${BLUE}, ${RED}, length(p) < 0.28)`, SIDES = `select(${BLUE}, ${RED}, p.x < 0)`;
    out.slit = { inside: await seen({ slitAt: 0.2 }, DISC), outside: await seen({ slitAt: 0.8 }, DISC), swept: await seen({ slitSweep: 1, slitReach: 1 }, DISC), sides: await seen({}, SIDES) };
    // A kick, and the film three quarters of a second and a second and a quarter after it.
    L.cut(); out.kick = [];
    for (let i = 0; i <= 75; i++) { const o = { seconds: i / 60, pic: 'vec3f(0.3)' }, s = { ...HELD, slitFlash: i > 0 && i <= 4 ? 1 : 0 }; if (i === 45 || i === 75) out.kick.push(await bytes(s, o)); else await L.frame(SW, SH, s, o, false); }
    // The shutter, on a hit two frames long and on one twenty long: the wall half a second after each began.
    out.shut = [];
    for (const long of [2, 20]) { L.cut(); for (let i = 0; i <= 30; i++) { const o = { seconds: i / 60, pic: 'vec3f(0.3)' }, s = { ...HELD, slitShut: i > 0 && i <= long ? 1 : 0 }; if (i === 30) out.shut.push(await bytes(s, o)); else await L.frame(SW, SH, s, o, false); } }
    // A snare's gel held for a quarter of a second over a white wall, and the same wall with no gel.
    out.gel = [];
    for (const g of [1, 0]) { L.cut(); for (let i = 0; i <= 30; i++) { const o = { seconds: i / 60, pic: 'vec3f(0.3)' }, s = { ...HELD, slitGel: i > 0 && i <= 15 ? g : 0 }; if (i === 30) out.gel.push(await bytes(s, o)); else await L.frame(SW, SH, s, o, false); } }
    L.cut();
    out.fades = [['cut-gels', 'classic', 'cut'], ['classic', 'gel-tiles', 'cut'], ['cut-gels', 'gel-tiles', 'cut'], ['slit-tunnel', 'classic', 'slit'], ['slit-tunnel', 'slit-gate', 'slit']].map(([a, b, k]) => ({ a, b, ...(k === 'cut' ? L.fade(a, b, 60, 'cutGels', 'cutKind', 'cutSize') : L.fade(a, b, 60, 'slitScan', 'slitShape', 'slitTurn')) }));
    out.errors = L.errors();
    return out;
  }, { W, H, BW, BH, T, HELD });
  const open = v => (typeof v === 'string' && v.startsWith('px:') ? new Uint8Array(Buffer.from(v.slice(3), 'base64')) : Array.isArray(v) ? v.map(open) : v);
  for (const k of ['gels', 'tiles', 'card', 'halfCard', 'under', 'kick', 'shut', 'gel']) r[k] = open(r[k]);
  for (const o of [r.film, r.slit, r.swell]) for (const k of Object.keys(o)) o[k] = open(o[k]);
  check('the shaders compile and draw without a validation error', r.errors.length === 0, r.errors.join(' | ').slice(0, 300));
  check('(e) at 0 the frame is the same to the byte; at 1 it is not', Math.max(...r.off) === 0 && Math.min(...r.on) > 0.2, `changed at 0: ${Math.max(...r.off)}; at 1, at least ${pct(Math.min(...r.on))} of the frame`);
  check('(f) the dimmer blacks them out', Math.max(...r.dark) <= 1 && Math.min(...r.lit) > 20, `brightest byte at dimmer 0: ${Math.max(...r.dark)}; mean at full ${r.lit.map(v => v.toFixed(0)).join(', ')}`);
  check('(g) nothing gives off light: over a dark plate every look is dark, and a gel makes nothing brighter', Math.max(...r.none.filter((_, i) => looks[i].id !== 'black-card')) === 0 && r.none[looks.findIndex(l => l.id === 'black-card')] <= 5 && Math.max(...r.brighter) <= 1,
    `brightest byte over a dark plate ${looks.map((l, i) => `${l.id} ${r.none[i]}`).join(', ')} (the card's own, 5 at most, is what leaks through it); the most a piece raised a byte ${Math.max(...r.brighter)}; all this with the liquid all there: as the looks ship, the bare lamp shows where they wipe it off, ${looks.map((l, i) => `${l.id} ${r.lamp[i]}`).join(', ')}`);

  // ── (h), (i): what lies over each point, from this file's own geometry ──
  const hx = BW / BH / 2, toByte = v => Math.round(255 * Math.min(1, Math.max(0, v)));
  /** How far inside (above 0) or outside the edge a point is, near enough to leave the edges out. */
  const inside = (f, o, x, y) => {
    const [cx, cy, w, h, a, kind, ring] = f.list.subarray(o, o + 7), dx = x - cx, dy = y - cy;
    const px = Math.cos(a) * dx + Math.sin(a) * dy, py = Math.cos(a) * dy - Math.sin(a) * dx, r = Math.hypot(px, py);
    if (kind === P_BOX) return Math.min(w - Math.abs(px), h - Math.abs(py));
    if (kind === P_DISC) return w - r;
    if (kind === P_RING) return ring - Math.abs(r - w);
    if (kind === P_HALF) return Math.min(w - Math.hypot(px, py + h / 2), py + h / 2);
    if (kind === P_QUARTER) return Math.min(2 * w - Math.hypot(px + w, py + h), px + w, py + h);
    if (kind === P_TRIANGLE) return Math.min(py + h, ((h - py) * w - Math.abs(px) * 2 * h) / Math.hypot(w, 2 * h));
    return NaN;
  };
  const walk = (f, each) => {
    for (let y = 1; y < BH; y += 3) for (let x = 1; x < BW; x += 3) {
      const ux = (x + 0.5) / BW * 2 * hx - hx, uy = 0.5 - (y + 0.5) / BH, over = [];
      let edge = false;
      for (let o = 0; o < f.n * CUT_FLOATS; o += CUT_FLOATS) { const d = inside(f, o, ux, uy), soft = 0.006 + 0.03 * f.list[o + 7]; if (Math.abs(d) < soft) edge = true; else if (d > 0) over.push(f.list.subarray(o + 8, o + 11)); }
      if (!edge) each((y * BW + x) * 4, over);
    }
  };
  {
    const LIT = [0.9, 0.8, 0.7], lines = []; let ok = true;
    for (const [id, px] of [['cut-gels', r.gels], ['gel-tiles', r.tiles]]) {
      const f = fill({ ...looks.find(l => l.id === id).settings, cutLiquid: 1, cutLift: 0 }, T, BW, BH);
      let n = 0, right = 0, crossed = 0, paint = 0, worst = 0;
      walk(f, (o, over) => {
        const off = want => Math.max(...want.map((v, k) => Math.abs(px[o + k] - toByte(v))));
        const d = off(LIT.map((v, k) => over.reduce((a, g) => a * g[k], v)));
        n++; if (d <= 2) right++; worst = Math.max(worst, d);
        if (over.length > 1) { crossed++; if (off(LIT.map((v, k) => v * over[over.length - 1][k])) <= 2) paint++; }
      });
      ok &&= right / n > 0.995 && crossed > 200 && paint / crossed < 0.3;
      lines.push(`${id} ${pct(right / n)} of ${n} points, ${crossed} under two pieces or more; the top piece alone is right at ${pct(paint / crossed)} of those`);
    }
    check('(h) pieces crossed let through the product of what each does', ok, lines.join('; '));
  }
  {
    const f = fill({ ...looks.find(l => l.id === 'black-card').settings, cutLift: 0 }, T, BW, BH);
    let holes = 0, clear = 0, card = 0, black = 0, mid = 0;
    walk(f, (o, over) => {
      if (over.length) { holes++; if (Math.max(...[0, 1, 2].map(k => Math.abs(r.card[o + k] - r.under[o + k]))) <= 1) clear++; if (Math.max(...[0, 1, 2].map(k => Math.abs(r.halfCard[o + k] - r.under[o + k]))) <= 1) mid++; }
      else { card++; if (Math.max(r.card[o], r.card[o + 1], r.card[o + 2]) <= 5) black++; }
    });
    check('(i) black card is black, and its holes show the liquid under them untouched, halfway through a fade too', holes > 1000 && card > 1000 && clear / holes > 0.995 && mid / holes > 0.995 && black / card > 0.995, `${pct(clear / holes)} of ${holes} points in holes, ${pct(mid / holes)} with the card half laid, ${pct(black / card)} of ${card} on the card`);
  }

  // ── (j), (k): the film ───────────────────────────────────────────────
  {
    // The far end wanders, so everything is read along rays from where it stands (gpu/slitScan.ts `eye`).
    const RATE = 192, REACH = 520, DEEP = 400, WALL = 0.2;
    const ray = (px, ran, a, d) => { const ex = 0.07 * Math.sin(ran * 0.0016), ey = 0.05 * Math.sin(ran * 0.0012), x = Math.round((ex + Math.cos(a) * d + hx) / (2 * hx) * BW - 0.5), y = Math.round((0.5 - ey - Math.sin(a) * d) * BH - 0.5); return x < 0 || y < 0 || x >= BW || y >= BH ? null : (y * BW + x) * 4; };
    /** How far out the blue goes, over twelve rays: the middle one. */
    const edge = (px, ran) => {
      const all = [];
      for (let i = 0; i < 12; i++) { let at = 0.49; for (let d = 0.489; d > 0.165; d -= 0.001) { const o = ray(px, ran, i / 12 * 2 * Math.PI, d); if (o !== null && px[o + 2] > px[o]) at = d; } all.push(at); }
      return all.sort((a, b) => a - b)[6];
    };
    // Blue is the film since, from the rim in: the newest row is shown at the frame's furthest corner (NEAR rows of depth), and a wall this far out is its depth less NEAR rows old.
    const NEAR = WALL * DEEP / (Math.hypot(hx, 0.5) + 0.09);
    const want = rows => WALL * DEEP / (NEAR + rows), F = r.film;
    const got = { a: edge(F.a, RATE), b: edge(F.b, 1.5 * RATE), slow: edge(F.slow, 1.5 * RATE), fast: edge(F.fast, 1.5 * RATE), half: edge(F.half, 0.75 * RATE), paused: edge(F.paused, 1.5 * RATE) };
    const near = (v, w) => Math.abs(v - w) < 0.012;
    check('(j) the newest film is at the rim, and each moment is as far down the tunnel as has run since', near(got.b, want(RATE)) && near(got.a, want(RATE / 2)) && got.b < got.a - 0.02 && near(got.half, want(RATE / 2)),
      `a second of blue comes in from the rim to ${got.b.toFixed(3)} of the short side from the far end, by the sum ${want(RATE).toFixed(3)}; half a second of it to ${got.a.toFixed(3)}, by the sum ${want(RATE / 2).toFixed(3)}; a second at half the speed ${got.half.toFixed(3)}`);
    check('(j) the same at thirty and at a hundred and twenty frames a second, and still while the show is paused', near(got.slow, got.b) && near(got.fast, got.b) && got.paused === got.b && !near(got.half, got.b),
      `${got.slow.toFixed(3)}, ${got.fast.toFixed(3)}, paused ${got.paused.toFixed(3)}; at half the speed ${got.half.toFixed(3)}`);
    const red = px => { let n = 0, all = 0; for (let i = 0; i < 24; i++) for (let d = 0.1; d < 0.45; d += 0.02) { const o = ray(px, 0, i / 24 * 2 * Math.PI, d); if (o !== null && px[o] + px[o + 2] > 20) { all++; if (px[o] > px[o + 2]) n++; } } return n / all; };
    const side = left => { let n = 0, all = 0; for (let i = -5; i <= 5; i++) for (let d = 0.2; d < 0.45; d += 0.02) { const o = ray(r.slit.sides, 0, i / 5 * 1.3 + (left ? Math.PI : 0), d); all++; if ((r.slit.sides[o] > r.slit.sides[o + 2]) === left) n++; } return n / all; };
    const [i, o, s] = [red(r.slit.inside), red(r.slit.outside), red(r.slit.swept)];
    check('(j) the slit sees the line it stands on, and swept it sees the rest', i > 0.99 && o < 0.01 && s > 0.15 && s < 0.85 && Math.min(side(true), side(false)) > 0.98,
      `a red disc on blue: a ring inside it ${pct(i)} red, outside ${pct(o)}, swept across ${pct(s)}; red on the left stays left at ${pct(side(true))} of points`);
    // The bar is 1.5 thousandths: 0.74 here, and 5.29 when every row of a frame was printed off one picture.
    // How far each pixel is off the line through its two neighbours, on the ray to the right, over the whole swell.
    const stairs = px => { const v = []; for (let x = Math.round(0.72 * BW); x < BW; x++) { let t = 0; for (let y = -6; y <= 6; y++) t += px[((BH / 2 + y) * BW + x) * 4]; v.push(t / 13); } let worst = 0; for (let i = 4; i < v.length - 4; i++) worst += Math.abs(v[i] - (v[i - 1] + v[i + 1]) / 2); return worst / (v.length - 8) / (Math.max(...v) - Math.min(...v)); };
    const [even, steps] = [stairs(r.swell.smooth), stairs(r.swell.held)];
    check('(j) no frame shows in the film: a light that swells smoothly is smooth down the near wall', even < 0.0015 && steps > 0.002, `${(1000 * even).toFixed(2)} thousandths of the swell off the smooth line at a pixel; a light that steps every fourth frame ${(1000 * steps).toFixed(2)}`);
    // (k) The bright band: where along a ray it is brightest, against the wall's own fall of light.
    const band = (px, ran) => { let best = 0, at = 0, floor = Infinity; for (let d = 0.17; d < 0.45; d += 0.002) { let v = 0, n = 0; for (let k = 0; k < 24; k++) { const q = ray(px, ran, k / 24 * 2 * Math.PI, d); if (q !== null) { v += px[q]; n++; } } v /= n; if (v > best) { best = v; at = d; } floor = Math.min(floor, v); } return [at, best / floor]; };
    const [k1, k2] = [band(r.kick[0], 45 / 60 * RATE), band(r.kick[1], 75 / 60 * RATE)];
    check('(k) a kick on the slit\'s lamp is a bright band that runs off down the walls', k1[1] > 1.5 && k2[1] > 1.5 && k2[0] < k1[0] - 0.015, `${k1[0].toFixed(3)} out and ${k1[1].toFixed(1)}× the wall three quarters of a second after, ${k2[0].toFixed(3)} and ${k2[1].toFixed(1)}× a second and a quarter after`);
    // (n) The lamp: five hits a second for four seconds, as the drums of (l) play them, and how many it lit.
    {
      let lamp = { ...SLIT_LAMP_READY }, lit = 0, up = false, most = 0, worst = 0; const at = [];
      for (let i = 0; i < 240; i++) { const t = i / 60, a = t % 0.2; lamp = stepSlitLamp(lamp, 0.6 * Math.exp(-a / 0.12), 1 / 60); if (lamp.flash > 0.3 && !up) { lit++; at.push(t); } up = lamp.flash > 0.3; most = Math.max(most, lamp.flash); }
      for (let i = 1; i < at.length; i++) worst = Math.max(worst, 1 / (at[i] - at[i - 1]));
      // And a dial turned up by hand in a second is followed, with no flash.
      let hand = { ...SLIT_LAMP_READY }, jump = 0; for (let i = 1; i <= 180; i++) { const was = hand.flash; hand = stepSlitLamp(hand, Math.min(1, i / 60), 1 / 60); jump = Math.max(jump, hand.flash - was); }
      const lum = 0.2126 * SLIT_GEL[0] + 0.7152 * SLIT_GEL[1] + 0.0722 * SLIT_GEL[2];
      check('(n) the lamp fires three times a second at most, at full strength, and a hand on its dial is followed without a flash', worst <= 3 && lit >= 8 && most > 0.59 && hand.flash > 0.99 && jump < 0.02,
        `${lit} of 20 hits lit in four seconds, ${worst.toFixed(2)} a second at the closest, the brightest ${most.toFixed(2)} of the 0.60 asked; a dial turned to 1 in a second is there in three, ${jump.toFixed(3)} a frame at most`);
      // The gel's band, on the ray it is on: as bright as the wall beside it, and another colour.
      const ring = px => { let v = [0, 0, 0], n = 0; for (let k = 0; k < 96; k++) { if (!within(k / 96)) continue; const q = ray(px, 0.5 * RATE, k / 96 * 2 * Math.PI, WALL * DEEP / (NEAR + 0.37 * RATE)); if (q !== null) { v = v.map((c, j) => c + px[q + j]); n++; } } return v.map(c => c / n); };
      // The first hit drops the flag 0.482 of the way round (0.1 and the golden step): the rays well inside it, and how much of the ring at that depth is not the wall's colour.
      const within = u => { const a = ((u - 0.482) % 1 + 1) % 1; return a > 0.03 && a < SLIT_GEL_SPAN - 0.03; };
      let tinted = 0; for (let k = 0; k < 360; k++) { const q = ray(r.gel[0], 0.5 * RATE, k / 360 * 2 * Math.PI, WALL * DEEP / (NEAR + 0.37 * RATE)); if (q !== null && Math.abs(r.gel[0][q] - r.gel[0][q + 1]) > 20) tinted++; }
      const [g, w] = [ring(r.gel[0]), ring(r.gel[1])], Y = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      check('(n) a snare\'s gel is a band of another colour, not a brighter one, over a fifth of the slit', Math.abs(lum - 1) < 0.01 && tinted / 360 > SLIT_GEL_SPAN - 0.03 && tinted / 360 < SLIT_GEL_SPAN + 0.01 && g[0] > w[0] * 1.3 && g[1] < w[1] * 0.8 && Math.abs(Y(g) / Y(w) - 1) < 0.2,
        `the gel passes ${lum.toFixed(3)} of a white light; its band is ${g.map(c => c.toFixed(0)).join(', ')} where the wall is ${w.map(c => c.toFixed(0)).join(', ')}, ${(Y(g) / Y(w)).toFixed(2)}× as bright, over ${pct(tinted / 360)} of the way round`);
      // The hairline: the share of the wall darker than the wall, after a short hit and a long one.
      const dark = px => { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 8 && px[i] < 0.75 * w[0]) n++; return n / (px.length / 4); };
      const [short, long] = r.shut.map(dark);
      check('(n) a hi-hat is one hairline of the shutter, however long the hit', short > 0.002 && short < 0.06 && Math.abs(long - short) < 0.25 * short, `${pct(short)} of the frame dark after a hit two frames long, ${pct(long)} after one twenty frames long`);
    }
  }
  {
    // (m) A tick is a sixtieth of the change. The most of a kind that is seen as it is swapped is what there is of it on either side.
    const cut = ticks => Math.max(0, ...ticks.slice(1).map((s, i) => (s.kind !== ticks[i].kind ? Math.max(s.amount, ticks[i].amount) : 0)));
    const own = f => ticks => ticks.slice(1, -1).every(s => (f.from.amount > 0 && s.kind === f.from.kind && s.dial === f.from.dial) || (f.to.amount > 0 && s.kind === f.to.kind && s.dial === f.to.dial));
    const lines = r.fades.map(f => [f, Math.max(cut(f.desk.slice(1, -1)), cut(f.stage.slice(1, -1))), own(f)(f.desk) && own(f)(f.stage)]);
    // Slit Tunnel and Classic both rest on the same slit, so nothing there would be swapped: the kinds that differ are the control.
    const old = r.fades.filter(f => f.from.kind !== f.to.kind).map(f => cut(f.desk.map((_, i) => ({ kind: i < 30 ? f.from.kind : f.to.kind, amount: f.from.amount + (f.to.amount - f.from.amount) * i / 60 }))));
    check('(m) a change of look never shows a kind neither look has, nor swaps one for another in the light', lines.every(([, c, o]) => c < 0.1 && o) && old.length >= 3 && Math.min(...old) > 0.4,
      `${lines.map(([f, c, o]) => `${f.a} to ${f.b} ${c.toFixed(2)}${o ? '' : ' (a stranger\'s dials)'}`).join(', ')}; switched at the middle, as other choices are, ${old.map(v => v.toFixed(2)).join(', ')}`);
  }
  // ── (l) Motion and flashes ───────────────────────────────────────────
  {
    const FPS = 30, SEC = 3, w = 160, h = 90, G = 10;
    const { film, quiet, errors } = await lab.page.evaluate(async ({ FPS, SEC, w, h, G }) => {
      const L = window.gelLab, lin = new Float32Array(256).map((_, i) => ((i / 255) <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
      const tiles = px => { const t = new Array(16 * 9).fill(0); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; t[Math.floor(y / G) * 16 + Math.floor(x / G)] += (0.2126 * lin[px[o]] + 0.7152 * lin[px[o + 1]] + 0.0722 * lin[px[o + 2]]) / (G * G); } return t; };
      const hit = (t, every, from) => { const a = ((t - from) % every + every) % every; return t < from ? 0 : Math.exp(-a / 0.12); };
      const out = {}, looks = L.looks();
      // The control: Black Card with its card taken off and put back by the drums.
      const strobe = { ...looks.find(l => l.id === 'black-card'), id: 'strobe' };
      for (const l of [...looks, strobe]) {
        const depth = k => l.settings.sceneMappings.find(m => m.setting === k)?.depth ?? 0;
        out[l.id] = []; L.cut();
        // A slit's film is two seconds of drums deep before it is watched.
        const lead = l.settings.slitScan > 0 ? 2 * FPS : 0;
        for (let i = -lead; i < FPS * SEC; i++) {
          const t = i / FPS + 4;
          // Five hits a second between the kick and the snare: over the limit of three, so a look that blinked on them would show. The liquid is bright, for the same reason: a dark one hides a gap.
          const kick = hit(t, 0.4, 0), snare = hit(t, 0.4, 0.2), hats = hit(t, 0.125, 0);
          const drums = { cutKick: depth('cutKick') * kick, cutSnare: depth('cutSnare') * snare, cutHats: depth('cutHats') * hats, slitFlash: depth('slitFlash') * Math.max(kick, snare), slitGel: depth('slitGel') * snare, slitShut: depth('slitShut') * hats };
          if (l === strobe) drums.cutGels = 1 - Math.max(kick, snare);
          // Bars in it, so a camera whose film stood still would not be seen to move.
          const px = await L.frame(w, h, { ...l.settings, ...drums }, { turn: 3 + i / FPS * 0.5 * (l.settings.cutSpeed ?? 1) * 1.6, seconds: t, pic: l.settings.slitScan > 0 ? 'mix(vec3f(0.95, 0.9, 0.85), vec3f(0.6, 0.55, 0.5), 0.5 + 0.5 * sin(length(p) * 60))' : 'vec3f(0.95, 0.9, 0.85)' }, i >= 0);
          if (i >= 0) out[l.id].push(tiles(px));
        }
      }
      // And with nobody drumming, for a second: what moves then is the hand's clock or the film, and nothing else can stand in for it.
      const quiet = {};
      for (const l of looks) {
        quiet[l.id] = []; L.cut();
        for (let i = 0; i < FPS; i++) quiet[l.id].push(tiles(await L.frame(w, h, { ...l.settings, cutKick: 0, cutSnare: 0, cutHats: 0, slitFlash: 0, slitGel: 0, slitShut: 0 }, { turn: 3 + i / FPS * 0.5 * (l.settings.cutSpeed ?? 1), seconds: 4 + i / FPS, pic: l.settings.slitScan > 0 ? 'mix(vec3f(0.95, 0.9, 0.85), vec3f(0.6, 0.55, 0.5), 0.5 + 0.5 * sin(length(p) * 60))' : 'vec3f(0.95, 0.9, 0.85)' })));
      }
      return { film: out, quiet, errors: L.errors() };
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
    const share = Object.entries(ours).map(([id, f]) => [id, flashing(f), still(quiet[id])]);
    check('(l) every look moves with no drums at all, and under a full kit none flashes over a quarter of the frame', share.every(([, f, m]) => f < 0.25 && m > 0.0005) && flashing(blink) === 1 && blinks > 0.25,
      `${share.map(([id, f, m]) => `${id} ${(100 * f).toFixed(0)}% (moves ${(1000 * m).toFixed(1)})`).join(', ')}; Black Card taken off and on by the drums ${(100 * blinks).toFixed(0)}%, a wall blinking at five a second ${100 * flashing(blink)}%`);
  }
} finally { await lab.close(); }
const bad = checks.filter(ok => !ok).length;
console.log(`${checks.length - bad}/${checks.length} cut gels and slit-scan checks pass`);
process.exit(bad ? 1 : 0);
