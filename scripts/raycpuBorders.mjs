/**
 * Line 0k of `npm run raytrace` (52-13o): the liquid where three foam walls meet, held to a tracer
 * that shares no code with the kernel's.
 *
 * Three bubbles that press do not meet in a line. The films bend away from one another and leave a
 * thread of water between them with three hollow sides, a Plateau border, and it is most of what a
 * camera sees of foam: the films are nearly clear and the thread bends light. The page has sent
 * each one since 52-13g (an axis, a radius) and the tracer counted them and drew three flat walls
 * running into a line.
 *
 * What is asked here is what a pixel's ray passes, end to end: the product of every face it
 * crosses, films by Airy, the thread's sides by Fresnel, its water by Beer. That number is wrong
 * if the thread is anywhere but where the page put it, is the wrong width, bends light the wrong
 * way, or lets a wall run on inside it. The known answer comes by another road than the kernel's.
 * The kernel walks face to face inside a cell it keeps count of; this one takes every surface the
 * ray's whole line could cross, sorts them, and asks of the middle of each stretch between two
 * which of the three gases or the water it lies in, by the least power distance and by the thread's
 * own cross-section. A face is where that answer changes. So no cell is ever entered by a rule.
 */
import { compileRayCpu, traceCpu } from './raycpu.mjs';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b, t) => a.map((v, i) => v + t * b[i]);
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const p3 = (v) => (Number.isFinite(v) ? v.toPrecision(3) : String(v));

/** A scene's three bubbles, with the walls and the thread the page itself works out for them (src/lib/rayCells.ts). */
export function pressed(O, balls, CAP, WALL) {
  const spheres = balls.map(([c, R]) => [...c, R, CAP, CAP, O.FILM_IOR, 0]), cells = O.computeFoamCells(Float32Array.from(spheres.flat()), spheres.length);
  const planes = [...Array(cells.planeCount).keys()].map((p) => [cells.planeSphere[p], ...cells.planeData.slice(p * 5, p * 5 + 4), WALL]);
  const borders = [...Array(cells.borderCount).keys()].map((b) => [[...cells.borderCells.slice(b * 3, b * 3 + 3)], [...cells.borderData.slice(b * 7, b * 7 + 3)], [...cells.borderData.slice(b * 7 + 3, b * 7 + 6)], cells.borderData[b * 7 + 6]]);
  return { spheres, planes, borders };
}

/**
 * The other road. `pass(o, d)` is the share a ray passes and the faces it crossed, by name, so that two
 * rays can be asked whether they met the same things in the same order.
 */
function foam(O, balls, [, axis, along, r], { CAP, WALL, dye, nw, level }) {
  // The thread's cross-section, in the plane square to its axis: each cell's side of it is a circle tangent to
  // that cell's two walls where the liquid gives out along them, r / √3 from the axis, whatever the walls' angle.
  const reach = r / Math.sqrt(3), arcs = balls.map(([c], i) => {
    const out = balls.filter((b, j) => j !== i).map(([other]) => unit(sub(other, c)));
    const away = unit(add(out[0], out[1], 1)), half = (Math.PI - Math.acos(dot(out[0], out[1]))) / 2;
    return { at: add(axis, away, -reach / Math.cos(half)), r: reach * Math.tan(half) };
  });
  const flat = (p) => { const q = sub(p, axis); return add(q, along, -dot(q, along)); };
  const mid = arcs.map((a) => flat(a.at));
  const inThread = (p) => {
    const q = flat(p), turn = [0, 1, 2].map((i) => dot(cross(sub(mid[(i + 1) % 3], mid[i]), sub(q, mid[i])), along));
    return (turn.every((v) => v > 0) || turn.every((v) => v < 0)) && arcs.every((a, i) => Math.hypot(...sub(q, mid[i])) > a.r);
  };
  const where = (p) => {
    const power = balls.map(([c, R]) => { const q = sub(p, c); return dot(q, q) - R * R; }), cell = power.indexOf(Math.min(...power));
    return power[cell] > 0 ? 'air' : inThread(p) ? 'water' : cell;
  };
  const roots = (a, b, c) => { const q = b * b - a * c; return q < 0 ? [] : [(-b - Math.sqrt(q)) / a, (-b + Math.sqrt(q)) / a]; };
  const pass = (from, look) => {
    let o = from, d = look, here = where(from), share = [1, 1, 1], met = '', thin = false;
    const wetFrom = [];   // each stretch in the thread's liquid: the height it starts at and the height it ends at
    for (let face = 0; face < 24; face++) {
      const cuts = [];
      for (const [c, R] of balls) { const q = sub(o, c); cuts.push(...roots(1, dot(q, d), dot(q, q) - R * R)); }
      for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) {
        const [a, Ra] = balls[i], [b, Rb] = balls[j], n = sub(b, a);
        cuts.push(((dot(b, b) - Rb * Rb - dot(a, a) + Ra * Ra) / 2 - dot(o, n)) / dot(d, n));
      }
      const e = add(d, along, -dot(d, along));
      for (const a of arcs) { const q = flat(o), m = sub(q, flat(a.at)); cuts.push(...roots(dot(e, e), dot(m, e), dot(m, m) - a.r * a.r)); }
      const line = cuts.filter((t) => t > 1e-9 && Number.isFinite(t)).sort((a, b) => a - b);
      line.push((line.at(-1) ?? 0) + 1);
      const k = line.findIndex((t, i) => i + 1 < line.length && where(add(o, d, (t + line[i + 1]) / 2)) !== here);
      if (k < 0) return { share, met, d, thin, wetFrom, stuck: here !== 'air' };
      const next = where(add(o, d, (line[k] + line[k + 1]) / 2)), p = add(o, d, line[k]);
      // A stretch too short for a float to step over is an edge, and edges are not asked about.
      if (line[k] < 2e-6 || line[k + 1] - line[k] < 2e-6) thin = true;
      // Nor is a face that near to where the ray crosses the plate's level: the kernel has stepped past it.
      if (level && Math.abs(p[2] - level) < 2e-6 * Math.abs(d[2])) thin = true;
      if (here === 'water') { share = share.map((v, c) => v * O.beer(dye[c], line[k])); wetFrom.push([o[2], p[2]]); }
      met += `${here}>${next} `;
      if (here === 'water' || next === 'water') {
        // Past the domes a thread has no surface of its own yet (52-13o-2), so a ray that finds its open end has no answer.
        if (here === 'air' || next === 'air') return { share, met, d, thin, stuck: true };
        const arc = here === 'water' ? next : here, out = unit(sub(flat(p), mid[arc])), n = dot(out, d) < 0 ? out : out.map((v) => -v);
        const n1 = here === 'water' ? nw : 1, n2 = here === 'water' ? 1 : nw, bent = O.refract(d, n, n1, n2);
        if (!bent) return { share, met: `${met}turned`, d, thin, wetFrom, stuck: false };
        const F = O.fresnel(-dot(d, n), n1, n2);
        share = share.map((v) => v * (1 - F)); d = bent;
      } else {
        const cap = here === 'air' || next === 'air', [c] = balls[here === 'air' ? next : here];
        const n = cap ? unit(sub(p, c)) : unit(sub(balls[next][0], balls[here][0]));
        const F = O.filmRgb(cap ? CAP : WALL, Math.abs(dot(d, n)), 1, O.FILM_IOR, 1);
        share = share.map((v, k2) => v * (1 - F[k2]));
      }
      o = p; here = next;
    }
    return { share, met, d, thin: true, stuck: true };
  };
  return { pass, axis, along, r };
}

/** `kit` is what line 0's scenes are built from in raycpu.mjs, so that a change of camera or of plate is made once. */
export function borderLines(check, O, { exe, text, base, size, jitter, rayOf, nw }) {
  // The control beside the empty one: the same shader with the thread's sides drawn as wide as the liquid's reach
  // along a wall, which is what they would be if the page's radius were read for the other length.
  const RIGHT = 'a.r = corner.w * sinHalf / cosHalf;', fat = compileRayCpu('thin-thread', [], text.replace(RIGHT, 'a.r = corner.w;'));
  // And the one that lets the plate's own level cut a thread it stands in.
  const LEVEL = 'if (inside <= -2) {', cut = compileRayCpu('cut-thread', [], text.replace(LEVEL, 'if (false) {'));
  const once = text.split(RIGHT).length === 2 && text.split(LEVEL).length === 2;
  const CAP = 400, WALL = 250, dye = [300, 100, 20];
  // Held clear of the water, under a camera that looks up, so that nothing but the foam is in front of it: the
  // first an even three with the thread upright, turned off the camera's own axes; the second uneven in size and
  // in spacing, so that no wall's angle is 120° and no two sides of the thread are alike.
  const ring = (R, z) => [20, 140, 260].map((a) => [[Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180), 0].map((v, k) => v * 0.0045 / Math.sqrt(3) + (k === 2 ? z : 0)), R]);
  const scenes = {
    'three alike, from the side': { balls: ring(0.003, 0.02), eye: [0.004, -0.04, 0.0185], fovY: 0.06 },
    'three unlike, aslant': { balls: [[[-0.0021, -0.0004, 0.0195], 0.0029], [[0.0023, 0.0007, 0.0204], 0.0033], [[0.0002, 0.0031, 0.0228], 0.0026]], eye: [-0.012, -0.036, 0.004], fovY: 0.04 },
    // The first again, over a plate with oil on its water. The liquid in a thread above the level is the top layer's,
    // so this one is full of oil: clearer than the dyed water and slower for light. Taken for water it is `other`.
    'three alike, over oil': {
      balls: ring(0.003, 0.02), eye: [0.004, -0.04, 0.0185], fovY: 0.06, holds: { dye: [0, 0, 0], nw: O.cauchy(O.CAUCHY_OIL.a, O.CAUCHY_OIL.b, 555) },
      plate: { media: [[1, 0, 0], [O.CAUCHY_OIL.a, O.CAUCHY_OIL.b, 0], [O.CAUCHY_WATER.a, O.CAUCHY_WATER.b, 1]], layers: [{ flat: 0.003, above: 0, below: 1 }, { flat: 0.002, above: 1, below: 2 }] },
    },
    // The first three again, with the water's level standing half way up the thread, as it does in foam that floats,
    // seen from lower down and closer: a level ray crosses a level almost nowhere (2 pixels of 1,128 could
    // tell), and only the rays that do cross it inside the thread, by the other road's count, are asked of the spoiled text. The
    // liquid is one liquid above the level and below it, so a ray that crosses it in the thread meets nothing. The
    // level is a narrow post up the middle of the foam, so that outside the foam there is only what the first had: the
    // post under it is met by rays that go down, and those are left out already.
    'three alike, the level through them': {
      balls: ring(0.003, 0.02), eye: [0.012, -0.03, 0.004], fovY: 0.012, level: 0.02,
      plate: { layers: [{ side: 33, heights: [...Array(33 * 33).keys()].map((i) => (Math.hypot(i % 33 - 16, Math.floor(i / 33) - 16) < 3 ? 0.02 : base.layers[0].flat)), above: 0, below: 1 }] },
    },
  };
  let ok = fat.ok && cut.ok && once, first = null;
  const said = [];
  for (const [what, { balls, eye, fovY, plate, holds, level }] of Object.entries(scenes)) {
    const cells = pressed(O, balls, CAP, WALL), one = cells.borders.length === 1 && cells.planes.length === 6;
    if (!one) { ok = false; said.push(`${what}: the page finds ${cells.planes.length} walls and ${cells.borders.length} threads, not 6 and 1`); continue; }
    const scene = { ...base, ...plate, eye, target: cells.borders[0][1], fovY, dye, ...cells }, truth = foam(O, balls, cells.borders[0], { CAP, WALL, dye, nw, level, ...holds });
    const water = holds && foam(O, balls, cells.borders[0], { CAP, WALL, dye, nw });
    const im = traceCpu(exe, 'thread', scene, { size, jitter }), bare = traceCpu(exe, 'nothread', { ...scene, borders: [] }, { size, jitter }), wide = traceCpu(fat.exe, 'thinthread', scene, { size, jitter });
    const lid = level && traceCpu(cut.exe, 'cutthread', scene, { size, jitter });
    const q = { seen: 0, wet: 0, bent: 0, turned: 0, wrong: 0, worst: 0, none: 0, thin: 0, left: 0, other: 0, across: 0, cut: 0 };
    for (let i = 0; i < size[0] * size[1]; i++) {
      const d = rayOf(im, i), t = truth.pass(im.eye, d);
      // An edge is where a ray a micron to one side meets other things: the kernel's floats may be on either side of it.
      const near = [[im.camera.r, 1], [im.camera.r, -1], [im.camera.u, 1], [im.camera.u, -1]].some(([v, s]) => truth.pass(add(im.eye, v, s * 1e-6), d).met !== t.met);
      // And the guide stops at eight faces, and a ray that comes down again has the plate under it to answer for.
      if (near || t.thin || t.stuck || t.met.split('>').length - 1 > 7 || t.d[2] < 0) { q.left++; continue; }
      if (!t.met) continue;
      const wet = t.met.includes('water'), off = (from) => Math.max(...t.share.map((v, c) => Math.abs(from.albedo[i * 4 + c] - v)));
      const bad = (v) => !(v < 2e-3);
      q.seen++; q.worst = Math.max(q.worst, off(im)); if (bad(off(im))) q.wrong++;
      if (!wet) continue;
      q.wet++; if (t.met.endsWith('turned')) q.turned++;
      if (bad(off(bare))) q.none++; if (bad(off(wide))) q.thin++;
      if (water) { const w = water.pass(im.eye, d).share; if (Math.max(...w.map((v, c) => Math.abs(v - t.share[c]))) > 2e-3) q.other++; }
      if (lid && t.wetFrom.some(([a, b]) => (a < level) !== (b < level))) { q.across++; if (bad(off(lid))) q.cut++; }
    }
    ok &&= q.seen > 5000 && q.wet > 500 && q.turned > 50 && q.wrong === 0 && q.none > 0.9 * q.wet && q.thin > 0.5 * q.wet && (!holds || q.other > 0.5 * q.wet) && (!level || (q.across > 100 && q.cut > 0.9 * q.across));
    said.push(`${what}: ${q.seen} pixels of foam, ${q.wet} of them through the thread (${p3(cells.borders[0][3] * 1e6)} µm, ${q.turned} turned back inside it), ${q.wrong} passing the wrong share (worst ${p3(q.worst)}, bar 0.002), ${q.left} on an edge or past it left out; with no thread, as it was, ${q.none} of the ${q.wet} are wrong, and with its sides too tight ${q.thin}${holds ? `; were its oil taken for water ${q.other}` : ''}${level ? `; of the ${q.across} that cross the level inside it, ${q.cut} are wrong were the level to cut it` : ''}`);
    first ??= scene;
  }
  check('0k. three bubbles that press leave a thread of water where their walls meet: a ray is bent by its hollow sides, dyed by its water and turned back past the critical angle, and no wall runs on inside it',
    ok, said.join('; ') + (once ? '' : '; the line that sizes the thread\'s sides, or the one that keeps the level out of it, is not in trace.msl once: bring them up to date in scripts/raycpuBorders.mjs') + (fat.ok ? '' : `; ${fat.said}`));
  return first;
}
