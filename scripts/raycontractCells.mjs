/**
 * raycontract's lines 9 to 13b: foam cells as clipped spheres (PLAN 52-13g).
 * Run by scripts/raycontract.mjs (`npm run raycontract`), on its helpers; not
 * a check of its own. It lives here because raycontract.mjs is near the size
 * where new code goes in a module beside the file.
 *
 * Bubbles pressed together on
 * the plate overlap (lib/bubbleStep.ts relaxes them as Durian's bubble model
 * does, soft discs that push apart in proportion to their overlap), and the
 * body carries each as a whole sphere, so the tracer draws two glass balls
 * passing through one another: the lens of space both claim is drawn twice
 * and no film stands between them. A real pair shares one film, the two
 * domes stop at it, and where three films meet the liquid gathers in a
 * Plateau border. The plan's model: each cell is its sphere cut by the
 * planes it shares with its neighbours, a film on each plane, a border where
 * three meet. What the page can be held to is the scene, from the body's own
 * spheres, with no new input (the encoder is handed the same bubble list):
 *   - the reader's `spheres[i].planes` is a list of `{ nx, ny, nz, off, film }`,
 *     one per neighbour the sphere crosses (centres nearer than the radii's
 *     sum, neither inside the other): a unit normal toward the neighbour, the
 *     plane n·(p − c_i) = off in metres from the sphere's own centre, the cell
 *     the side n·(p − c_i) ≤ off, the film's thickness in nm;
 *   - the plane is the one through the circle where the two spheres meet:
 *     off_i = (d² + R_i² − R_j²) / 2d along the line of centres (in three
 *     dimensions: `bubbleCentreZ` sits unequal bubbles at unequal heights, so
 *     the line tilts). Only that plane leaves no gap and no overlap between
 *     the two clipped cells, and it is one wall seen from both sides
 *     (n_i = −n_j, off_i + off_j = d, one film);
 *   - `borders` on the scene is a list of `{ cells: [i, j, k], x, y, z, dx, dy,
 *     dz, r }`, one per three cells that each cross the other two: a point on
 *     the line the three walls share (the three planes above always meet in
 *     one line, the spheres' radical axis), its unit direction, and the
 *     border's radius of curvature in metres.
 * Not held: how thick the film is beyond a soap film's range (a Newton black
 * film's 4 nm to a young film's 5 µm) and the border's size beyond "smaller
 * than its smallest cell": both are the build's to argue from the foam's
 * liquid in its item. Not held either: that a real wall between unequal
 * bubbles is a cap of radius R_i·R_j / (R_j − R_i) bowed into the larger
 * (Plateau), which the plan's plane stands in for; the log entry says so.
 *
 * What a review of the first draft found, and the lines that answer it. On
 * the raft alone two wrong builds read right: every bubble there is equal and
 * level, so a wall half way between two centres is the radical plane, and a
 * border laid through the mean of three centres pointing straight up is the
 * line the walls share. Lines 9b, 11b and 13 add three unequal bubbles in
 * mutual touch at three heights, where the walls tilt, none is half way and
 * the shared line leans 11°; line 13 also asks that the border's point lies
 * inside all three cells (a point 5 m up the right line passed before). A
 * bubble wholly inside another never meets it, so line 11b asks that neither
 * carries a wall. And a reader that works the walls out for itself from the
 * spheres it reads passed every line while the body carried nothing new, so
 * the Mac's tracer, which reads only the bytes (RayFields.swift), would still
 * draw whole crossing spheres: lines 12b and 13b move one sphere 0.6 mm in
 * the bytes after they are encoded (9c proves the move) and ask for the walls
 * and borders of the raft as it was encoded. Only what was written into the
 * body at encode time can answer that. Each was run against a build that
 * sends the walls (all pass) and against builds that derive them in the
 * reader, lay them half way, lay borders far up the line, or wall the
 * enclosed bubble (12b, 13, 13b; 10, 11b, 12; 13; 11b fail, in that order).
 *
 * The lines are listed in raycontract.mjs's header, with the rule for owed
 * ones: [cells] prints as owed while no sphere the page's reader returns
 * carries a plane, [borders] while no scene it returns carries a border.
 */
export async function cellLines({ L, F, SIDE, DISH, check, owedCheck, absent, decode, decodeErrs, lastDecodeErr, encode, readBody, tryDecode, bubbles, sphereOk, near, p3 }) {
  // Shares of the dish, as the bubble list holds them: 3 mm bubbles 4.5 mm apart (their walls' circle is 0.66 of a
  // radius wide, and three such meet 0.87 of a radius from each centre, well inside all three).
  const R = 0.015, D = 1.5 * R;
  const PAIRS = [[0.3, 0.4, R], [0.3 + D, 0.4, R], [0.65, 0.6, 0.02], [0.65, 0.622, 0.008], [0.2, 0.75, 0.01]];
  const RAFT = [[0.5, 0.5, R], ...Array.from({ length: 6 }, (_, k) => [0.5 + D * Math.cos((k * Math.PI) / 3), 0.5 + D * Math.sin((k * Math.PI) / 3), R])];
  // Three unequal bubbles in mutual touch, 3, 1.6 and 1.2 mm: `bubbleCentreZ` sits them at 2, 1.6 and 1.47 mm, so
  // no two centres are level, every wall tilts, no offset is half a spacing and the line the three walls share leans
  // 11° off upright (1.94 mm of it lies inside all three). The raft alone cannot tell the radical plane from a plane
  // half way, or its borders from the mean of three centres pointing straight up: all its bubbles are equal and
  // level, so those wrong answers are right there. Then a 1.2 mm bubble wholly inside a 4 mm one (centres 1.13 mm
  // apart in three dimensions): the spheres never meet, so there is no circle to put a wall through.
  const TRIO = [[0.4, 0.65, 0.015], [0.415, 0.65, 0.008], [0.411, 0.659, 0.006], [0.25, 0.25, 0.02], [0.255, 0.25, 0.006]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /* Every sphere's walls from the body's own spheres: one per neighbour it crosses, the plane through the circle where the two meet. */
  const walls = (sp) => {
    const out = [];
    for (let i = 0; i < sp.length; i++) for (let j = 0; j < sp.length; j++) {
      const v = [sp[j].x - sp[i].x, sp[j].y - sp[i].y, sp[j].z - sp[i].z], d = Math.hypot(...v);
      if (i === j || d >= sp[i].r + sp[j].r || d <= Math.abs(sp[i].r - sp[j].r)) continue;
      out.push({ i, j, d, n: v.map((c) => c / d), off: (d * d + sp[i].r ** 2 - sp[j].r ** 2) / (2 * d) });
    }
    return out;
  };
  const threes = (sp) => {
    const w = walls(sp), wall = (i, j) => w.find((q) => q.i === i && q.j === j), out = [];
    for (let i = 0; i < sp.length; i++) for (let j = i + 1; j < sp.length; j++) for (let k = j + 1; k < sp.length; k++) {
      if (wall(i, j) && wall(i, k) && wall(j, k)) out.push({ cells: [i, j, k], a: wall(i, j), b: wall(i, k) });
    }
    return out;
  };
  const planesOf = (s) => (s?.spheres ?? []).reduce((n, q) => n + (q.planes?.length ?? 0), 0);
  /* The reader's planes against the walls the body's spheres ask for. */
  const judge = (s, mine) => {
    const want = walls(mine.spheres), sp = s?.spheres ?? [], got = planesOf(s);
    let found = 0, nMiss = 0, offMiss = 0, films = 0;
    for (const w of want) {
      const facing = (list, n) => (list ?? []).find((q) => dot([q.nx, q.ny, q.nz], n) > 0.99);
      const p = facing(sp[w.i]?.planes, w.n), back = facing(sp[w.j]?.planes, w.n.map((c) => -c));
      if (!p) continue;
      found++;
      nMiss = Math.max(nMiss, Math.hypot(p.nx - w.n[0], p.ny - w.n[1], p.nz - w.n[2]));
      offMiss = Math.max(offMiss, Math.abs(p.off - w.off));
      if (p.film >= 4 && p.film <= 5000 && back && near(back.film, p.film, 1e-6)) films++;
    }
    const ok = want.length > 0 && got === want.length && found === want.length && nMiss < 1e-5 && offMiss < 2e-7 && films === want.length;
    return { ok, want: want.length, got, per: sp.map((q) => q.planes?.length ?? 0).join(' '),
      said: `${got} plane(s) on the reader's spheres of the ${want.length} the body's spheres ask for${found ? `; ${found} found, normals off by ${p3(nMiss)} (bar 1e-5), offsets by ${p3(offMiss)} m (bar 2e-7), ${films} with one film of 4 to 5000 nm seen from both sides` : ''}` };
  };
  /* raysFrame on a stand-in solver of still, level liquid, the list as its view's bubbles: the bytes it sends. */
  const live = async (list) => {
    const Fluid = globalThis.__raycontractFluid;
    const solver = Object.assign(Object.create(Fluid.prototype), {
      readField: async () => new Float32Array(SIDE * SIDE * 4),
      readSurfaceHeight: async () => ({ n: SIDE, data: new Float32Array(SIDE * SIDE) }),
    });
    let sent = null;
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (_url, init) => { sent = init?.body; return { ok: true }; };
    const view = { settings: { rays: 2, raysLamp: 0 }, cellClock: 0, bubbles: { count: list.length }, bubblePack: bubbles(list) };
    try {
      // Asked again while line 4's send is still finishing (the frame sends one body at a time), until one goes.
      for (let t = 0; t < 200 && !sent; t++) { F.raysFrame(view, [{ gpu: solver }], 1); await new Promise((r) => setTimeout(r, 5)); }
    } finally { globalThis.fetch = realFetch; }
    return sent ? new Uint8Array(sent.buffer ?? sent, sent.byteOffset ?? 0, sent.byteLength) : null;
  };

  const threw0 = decodeErrs.length;
  const pairBytes = encode({ bubbles: bubbles(PAIRS) }), raftBytes = encode({ bubbles: bubbles(RAFT) });
  const trioBytes = encode({ bubbles: bubbles(TRIO) });
  const pairs = readBody(pairBytes), raft = readBody(raftBytes), trio = readBody(trioBytes);
  // The raft's body again with one outer bubble moved 0.6 mm outward in the bytes after the page wrote them (its
  // x, the first float of the second sphere's eight). The walls and borders the page sent are still those of the
  // raft as it was encoded; a reader that works them out again from the spheres it reads returns the moved raft's.
  const NUDGE = 0.2 * R * DISH;
  const movedBytes = Uint8Array.from(raftBytes);
  {
    const h = new DataView(movedBytes.buffer), hs = h.getUint32(8, true), ds = h.getUint32(12, true), ms = h.getUint32(16, true);
    const at = L.RAY_FIELDS_HEADER + 4 * (hs * hs + ds * ds * 4 + ms * ms * 2 + 8);
    h.setFloat32(at, h.getFloat32(at, true) + NUDGE, true);
  }
  const moved = readBody(movedBytes);
  const liveBytes = await live(PAIRS), liveMine = liveBytes ? readBody(liveBytes) : null;
  const where = (b, list) => b.spheres.length === list.length && list.every(([x, y, r], i) => sphereOk(b.spheres[i], x, y, r * DISH));
  const pw = walls(pairs.spheres), rw = walls(raft.spheres), r3 = threes(raft.spheres);
  const tw = walls(trio.spheres), t3 = threes(trio.spheres), mw = walls(moved.spheres);
  const tz = trio.spheres.slice(0, 3).map((q) => q.z), [big, small] = trio.spheres.slice(3);
  const apart = Math.hypot(small.x - big.x, small.y - big.y, small.z - big.z);
  // How much of the line a three's walls share lies inside its cells: the point of it nearest the first centre (in
  // the plane of the three centres), and half the chord the spheres cut from the line. Every point of that line has
  // one power to all three spheres, so the three cut the same chord or none.
  const shared = (t, sp) => {
    const g = dot(t.a.n, t.b.n), u = (t.a.off - g * t.b.off) / (1 - g * g), v = (t.b.off - g * t.a.off) / (1 - g * g);
    const p = [0, 1, 2].map((k) => u * t.a.n[k] + v * t.b.n[k]), axis = cross(t.a.n, t.b.n), al = Math.hypot(...axis);
    return { half: Math.sqrt(Math.max(0, sp[t.cells[0]].r ** 2 - dot(p, p))), lean: Math.acos(Math.abs(axis[2]) / al) * 180 / Math.PI };
  };
  const ts = t3.length === 1 ? shared(t3[0], trio.spheres) : { half: 0, lean: 0 };
  const trioOk = where(trio, TRIO) && tw.length === 6 && tw.every((w) => w.i < 3 && w.j < 3) && t3.length === 1 && t3[0].cells.join() === '0,1,2'
    && Math.min(Math.abs(tz[0] - tz[1]), Math.abs(tz[0] - tz[2]), Math.abs(tz[1] - tz[2])) > 1e-4 && ts.half > 5e-4 && ts.lean > 5
    && tw.every((w) => Math.abs(w.off - w.d / 2) > 1e-4) && apart + small.r < big.r;
  const movedOk = near(moved.spheres[1].x - raft.spheres[1].x, NUDGE, 1e-7) && mw.length === 24 && threes(moved.spheres).length === 6
    && Math.abs(mw.find((w) => w.i === 0 && w.j === 1).off - rw.find((w) => w.i === 0 && w.j === 1).off) > 1e-4;
  const lens = (w, b) => b.spheres[w.i].r + b.spheres[w.j].r - w.d;
  check('9. the control: pressed bubbles reach the body as whole spheres that cross (the old path), where they were written; the bubble apart crosses none; the raft\'s seven cross as twelve pairs and six threes',
    where(pairs, PAIRS) && where(raft, RAFT) && pw.length === 4 && pw.every((w) => w.i < 4 && w.j < 4 && (w.i >> 1) === (w.j >> 1)) && rw.length === 24 && r3.length === 6 && threes(pairs.spheres).length === 0,
    `pairs: ${pairs.spheres.length} whole spheres, ${pw.length / 2} crossing pair(s), ${pw.filter((w) => w.i < w.j).map((w) => `${p3(lens(w, pairs) * 1000)} mm deep into one another`).join(' and ')}; raft: ${raft.spheres.length} spheres, ${rw.length / 2} pairs, ${r3.length} threes`);
  check('9b. the control: three unequal bubbles reach the body at three heights and cross as three pairs and one three, no wall half way, their shared line leaning and inside all three; the bubble wholly inside another crosses nothing',
    trioOk, `heights ${tz.map((q) => p3(q * 1000)).join(', ')} mm; ${tw.length / 2} crossing pair(s), ${t3.length} three(s), walls ${tw.filter((w) => w.i < w.j).map((w) => `${p3(w.off * 1000)} of ${p3(w.d * 1000)} mm out`).join(', ')}; the shared line leans ${p3(ts.lean)}° with ${p3(ts.half * 2000)} mm of it inside the three; the inner bubble's far side is ${p3((apart + small.r) * 1000)} mm from the centre of a ${p3(big.r * 1000)} mm one`);
  check('9c. the control: the raft\'s body with one bubble moved in its bytes reads back as that raft moved, crossing as before, its walls elsewhere',
    movedOk, `the second sphere reads ${p3((moved.spheres[1].x - raft.spheres[1].x) * 1000)} mm further out; ${mw.length / 2} pairs, ${threes(moved.spheres).length} threes; the middle's wall toward it would be ${p3(mw.find((w) => w.i === 0 && w.j === 1).off * 1000)} mm out, not ${p3(rw.find((w) => w.i === 0 && w.j === 1).off * 1000)}`);

  const sPairs = tryDecode(pairBytes, 'line 10'), sRaft = tryDecode(raftBytes, 'line 11'), sLive = liveBytes ? tryDecode(liveBytes, 'line 12') : null;
  const sTrio = tryDecode(trioBytes, 'line 11b'), sMoved = tryDecode(movedBytes, 'line 12b');
  const threw = decodeErrs.length > threw0;
  absent.cells = !decode || (!threw && planesOf(sPairs) + planesOf(sRaft) + planesOf(sLive) + planesOf(sTrio) + planesOf(sMoved) === 0);
  absent.borders = !decode || (!threw && !(sPairs?.borders?.length || sRaft?.borders?.length || sTrio?.borders?.length || sMoved?.borders?.length));
  const none = !decode ? 'rays.ts exports no decodeRayFields, the page\'s reader of the bytes' : threw ? `decodeRayFields threw: ${lastDecodeErr()}` : '';

  const jp = judge(sPairs, pairs);
  owedCheck('cells', '10. two pressed pairs (equal, and a 4 mm bubble against a 1.6 mm one at another height) and a bubble apart: each pressed sphere carries exactly one plane, its normal along the line of centres, through the circle where the two spheres meet, one film from both sides; the bubble apart carries none',
    jp.ok && jp.per === '1 1 1 1 0', none || `${jp.said}; per sphere ${jp.per} (1 1 1 1 0 asked)`);
  const jr = judge(sRaft, raft);
  const half = (sRaft?.spheres?.[0]?.planes ?? []).every((q) => near(q.off, (D * DISH) / 2, 2e-7));
  owedCheck('cells', '11. a raft, one bubble with six equal neighbours 1.5 radii away: the middle carries six planes each half the spacing out, each outer one three, twenty-four in all',
    jr.ok && jr.per === '6 3 3 3 3 3 3' && half, none || `${jr.said}; per sphere ${jr.per} (6 3 3 3 3 3 3 asked); the middle's ${half ? '' : 'not '}all ${p3((D * DISH * 1000) / 2)} mm out`);
  const jt = judge(sTrio, trio);
  owedCheck('cells', '11b. three unequal bubbles at three heights and a bubble wholly inside another: each of the three carries two planes, tilted along its lines of centres, each through its own circle (none half way); the enclosed pair carries none',
    jt.ok && jt.per === '2 2 2 0 0', none || `${jt.said}; per sphere ${jt.per} (2 2 2 0 0 asked)`);
  check('12. held: raysFrame handed the pressed pairs as its view\'s bubbles sends their five spheres',
    !!liveMine && where(liveMine, PAIRS), liveMine ? `${liveMine.spheres.length} spheres in ${liveBytes.byteLength} bytes` : `nothing sent: ${F.rayStats ? `${F.rayStats.errors} error(s)` : ''}`);
  const jl = judge(sLive, liveMine ?? { spheres: [] });
  owedCheck('cells', '12. the live path: the body raysFrame sends for the pressed pairs carries the same walls',
    jl.ok && jl.per === '1 1 1 1 0', none || (!liveBytes ? 'raysFrame sent nothing' : `${jl.said}; per sphere ${jl.per}`));

  // The walls are in the bytes. Lines 10 to 12 hold the reader's planes against walls this file works out from the
  // same spheres, so a reader that did that sum itself would pass them with the encoder untouched, the body the
  // tracer on the Mac reads no different, and the films and borders (whose thickness and size come from the foam's
  // liquid, which only the page has) nowhere in it. The moved body tells the two apart: what was sent is the raft's.
  const jm = judge(sMoved, raft);
  owedCheck('cells', '12b. the walls cross in the bytes: with one bubble of the raft moved in the body after it was written, the reader still returns the walls the page sent, the raft\'s as encoded',
    jm.ok && jm.per === '6 3 3 3 3 3 3', none || `${jm.said} (the raft as encoded; a reader that works the walls out from the spheres it reads gives the moved raft's, ${p3(Math.abs(mw.find((w) => w.i === 0 && w.j === 1).off - rw.find((w) => w.i === 0 && w.j === 1).off) * 1000)} mm off)`);

  // The borders: each on the line its three walls share. A point p of the border is on walls a and b of its first cell
  // (so on the third wall too: the three planes meet in the one line), and the border runs along a × b. The point is
  // asked inside all three of its cells as well: the line runs on for ever, and a border given 5 m up it is on the
  // line and nowhere in the foam.
  const edges = (s, mine, want) => {
    const bs = s?.borders ?? [];
    let onMiss = 0, alongMiss = 0, sized = 0, matched = 0, inside = 0;
    for (const t of want) {
      const b = bs.find((q) => [...(q.cells ?? [])].sort((x, y) => x - y).join() === t.cells.join());
      if (!b) continue;
      matched++;
      const c = mine.spheres[t.cells[0]], p = [b.x - c.x, b.y - c.y, b.z - c.z], axis = cross(t.a.n, t.b.n), al = Math.hypot(...axis);
      onMiss = Math.max(onMiss, Math.abs(dot(t.a.n, p) - t.a.off), Math.abs(dot(t.b.n, p) - t.b.off));
      alongMiss = Math.max(alongMiss, Math.abs(Math.hypot(b.dx, b.dy, b.dz) - 1), 1 - Math.abs(dot([b.dx, b.dy, b.dz], axis)) / al);
      if (b.r > 0 && b.r < Math.min(...t.cells.map((i) => mine.spheres[i].r))) sized++;
      if (t.cells.every((i) => Math.hypot(b.x - mine.spheres[i].x, b.y - mine.spheres[i].y, b.z - mine.spheres[i].z) < mine.spheres[i].r)) inside++;
    }
    const n = want.length;
    return { ok: bs.length === n && matched === n && onMiss < 2e-7 && alongMiss < 1e-6 && sized === n && inside === n,
      said: `${bs.length} border(s) of ${n}, ${matched} on a three of the body's; off their walls' line by ${p3(onMiss)} m (bar 2e-7), off its direction by ${p3(alongMiss)} (bar 1e-6), ${sized} sized, ${inside} with their point inside all three cells` };
  };
  const er = edges(sRaft, raft, r3), et = edges(sTrio, trio, t3), em = edges(sMoved, raft, r3);
  owedCheck('borders', '13. the raft has six Plateau borders and the three unequal bubbles one, one per three cells in mutual touch, each on the line its three walls share, along it, its point inside all three cells, with a radius above nothing and under its cells\'; the pairs have none',
    er.ok && et.ok && !(sPairs?.borders?.length),
    none || `raft: ${er.said}; the unequal three: ${et.said}; the pairs have ${sPairs?.borders?.length ?? 0}`);
  owedCheck('borders', '13b. the borders cross in the bytes: with one bubble of the raft moved in the body after it was written, the reader still returns the borders the page sent',
    em.ok, none || `${em.said} (the raft as encoded)`);
}
